// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ByteHasher} from "./helpers/ByteHasher.sol";
import {IWorldID} from "./interfaces/IWorldID.sol";
import {IPermit2} from "./interfaces/IPermit2.sol";
import {IERC20} from "./interfaces/IERC20.sol";

/// @title Kye — a single rotating savings circle.
/// @notice `size` verified humans each contribute `contributionAmount` per round; one member
///         collects the full pot per round. World ID gates join to one-human-one-seat.
/// @dev All circle state lives on-chain. No owner, no upgrades, no admin keys.
contract Kye {
    using ByteHasher for bytes;

    // ------------------------------------------------------------------
    // Errors
    // ------------------------------------------------------------------
    error NotForming();
    error NotActive();
    error AlreadyCompleted();
    error InvalidNullifier();
    error AlreadyMember();
    error CircleFull();
    error NotMember();
    error AlreadyContributed();
    error NotRecipient();
    error ContributionsIncomplete();

    // ------------------------------------------------------------------
    // Types
    // ------------------------------------------------------------------
    enum State {
        Forming,
        Active,
        Completed
    }

    struct CircleSummary {
        bytes32 circleId;
        address creator;
        address asset;
        uint256 contributionAmount;
        uint256 roundDuration;
        uint256 size;
        uint256 seatsFilled;
        uint256 currentRound;
        uint256 roundStart;
        State state;
    }

    struct RoundStatus {
        uint256 round;
        address recipient;
        uint256 contributedCount;
        uint256 roundEndsAt;
        bool payoutClaimable;
    }

    // ------------------------------------------------------------------
    // Immutables (per-circle)
    // ------------------------------------------------------------------
    bytes32 public immutable circleId;
    address public immutable creator;
    address public immutable asset;
    uint256 public immutable contributionAmount;
    uint256 public immutable roundDuration;
    uint256 public immutable size;
    IWorldID public immutable worldId;
    IPermit2 public immutable permit2;
    uint256 public immutable externalNullifier;
    uint256 internal constant GROUP_ID_ORB = 1;

    // ------------------------------------------------------------------
    // Storage
    // ------------------------------------------------------------------
    State public state;
    uint256 public currentRound;
    uint256 public roundStart;
    address[] public members;

    mapping(address => bool) public isMember;
    mapping(uint256 => bool) public usedNullifiers;
    mapping(uint256 => mapping(address => bool)) public contributedThisRound;
    mapping(uint256 => uint256) public contributedCountThisRound;
    mapping(uint256 => bool) public payoutClaimed;

    // ------------------------------------------------------------------
    // Events
    // ------------------------------------------------------------------
    event Joined(address indexed member, uint256 seatIndex, uint256 nullifierHash);
    event Activated(uint256 roundStart);
    event Contributed(address indexed member, uint256 indexed round, uint256 amount);
    event PaidOut(address indexed recipient, uint256 indexed round, uint256 amount);
    event RoundAdvanced(uint256 indexed newRound, uint256 newRoundStart);
    event Completed(uint256 finalRound);

    // ------------------------------------------------------------------
    // Constructor
    // ------------------------------------------------------------------
    /// @param _circleId Unique circle id, used as the World ID signal.
    /// @param _creator Deployer of the circle (first seat).
    /// @param _asset ERC20 used for contributions (USDC on World Chain).
    /// @param _contributionAmount Fixed per-round contribution.
    /// @param _roundDuration Seconds per round.
    /// @param _size Total seats.
    /// @param _worldId IWorldID router.
    /// @param _permit2 Permit2 contract.
    /// @param _appId World ID app id string (e.g. `app_abc...`).
    /// @param _actionId Registered action id (e.g. `join-circle`).
    constructor(
        bytes32 _circleId,
        address _creator,
        address _asset,
        uint256 _contributionAmount,
        uint256 _roundDuration,
        uint256 _size,
        IWorldID _worldId,
        IPermit2 _permit2,
        string memory _appId,
        string memory _actionId
    ) {
        require(_size >= 2, "size<2");
        require(_contributionAmount > 0, "amount=0");
        require(_roundDuration >= 1 minutes, "round<1m");
        require(_creator != address(0), "creator=0");
        require(_asset != address(0), "asset=0");

        circleId = _circleId;
        creator = _creator;
        asset = _asset;
        contributionAmount = _contributionAmount;
        roundDuration = _roundDuration;
        size = _size;
        worldId = _worldId;
        permit2 = _permit2;

        externalNullifier =
            abi.encodePacked(abi.encodePacked(_appId).hashToField(), _actionId).hashToField();

        state = State.Forming;
    }

    // ------------------------------------------------------------------
    // Join (World ID gated)
    // ------------------------------------------------------------------
    /// @notice Join the circle using a World ID proof whose signal is the circleId.
    /// @param root Merkle root from IDKit.
    /// @param nullifierHash Proof-of-uniqueness hash.
    /// @param proof Zero-knowledge proof.
    function join(uint256 root, uint256 nullifierHash, uint256[8] calldata proof) external {
        if (state != State.Forming) revert NotForming();
        if (isMember[msg.sender]) revert AlreadyMember();
        if (members.length >= size) revert CircleFull();
        if (usedNullifiers[nullifierHash]) revert InvalidNullifier();

        worldId.verifyProof(
            root,
            GROUP_ID_ORB,
            abi.encodePacked(circleId).hashToField(),
            nullifierHash,
            externalNullifier,
            proof
        );

        usedNullifiers[nullifierHash] = true;
        isMember[msg.sender] = true;
        members.push(msg.sender);

        emit Joined(msg.sender, members.length - 1, nullifierHash);

        if (members.length == size) {
            state = State.Active;
            roundStart = block.timestamp;
            emit Activated(block.timestamp);
        }
    }

    // ------------------------------------------------------------------
    // Contribute (Permit2)
    // ------------------------------------------------------------------
    /// @notice Contribute the fixed amount for the current round via Permit2.
    /// @dev Caller must have already granted a Permit2 allowance to this contract
    ///      for `asset`. The Mini App bundles `permit2.approve(...)` and this call
    ///      into a single user op (`expiration = 0`, consumed same-tx).
    function contribute() external {
        if (state != State.Active) revert NotActive();
        if (!isMember[msg.sender]) revert NotMember();
        uint256 round = currentRound;
        if (contributedThisRound[round][msg.sender]) revert AlreadyContributed();

        contributedThisRound[round][msg.sender] = true;
        contributedCountThisRound[round] += 1;

        permit2.transferFrom(msg.sender, address(this), uint160(contributionAmount), asset);

        emit Contributed(msg.sender, round, contributionAmount);
    }

    // ------------------------------------------------------------------
    // Claim payout
    // ------------------------------------------------------------------
    /// @notice The current round's recipient claims the full pot once every seat has contributed.
    function claimPayout() external {
        if (state != State.Active) revert NotActive();
        uint256 round = currentRound;
        address recipient = members[round];
        if (msg.sender != recipient) revert NotRecipient();
        if (contributedCountThisRound[round] != size) revert ContributionsIncomplete();
        if (payoutClaimed[round]) revert AlreadyContributed();

        payoutClaimed[round] = true;
        uint256 pot = contributionAmount * size;

        // Effects before interaction.
        uint256 nextRound = round + 1;
        currentRound = nextRound;

        require(IERC20(asset).transfer(recipient, pot), "xfer fail");
        emit PaidOut(recipient, round, pot);

        if (nextRound == size) {
            state = State.Completed;
            emit Completed(round);
        } else {
            roundStart = block.timestamp;
            emit RoundAdvanced(nextRound, block.timestamp);
        }
    }

    // ------------------------------------------------------------------
    // Views (one call per screen)
    // ------------------------------------------------------------------
    function getMembers() external view returns (address[] memory) {
        return members;
    }

    function getCircleSummary() external view returns (CircleSummary memory) {
        return CircleSummary({
            circleId: circleId,
            creator: creator,
            asset: asset,
            contributionAmount: contributionAmount,
            roundDuration: roundDuration,
            size: size,
            seatsFilled: members.length,
            currentRound: currentRound,
            roundStart: roundStart,
            state: state
        });
    }

    function getCurrentRecipient() public view returns (address) {
        if (state != State.Active) return address(0);
        return members[currentRound];
    }

    function getRoundStatus() external view returns (RoundStatus memory) {
        uint256 round = currentRound;
        address recipient = state == State.Active ? members[round] : address(0);
        uint256 count = contributedCountThisRound[round];
        uint256 endsAt = state == State.Active ? roundStart + roundDuration : 0;
        return RoundStatus({
            round: round,
            recipient: recipient,
            contributedCount: count,
            roundEndsAt: endsAt,
            payoutClaimable: state == State.Active && count == size && !payoutClaimed[round]
        });
    }

    /// @notice Addresses in the current round that have not yet contributed.
    function getMissingContributors() external view returns (address[] memory missing) {
        if (state != State.Active) return new address[](0);
        uint256 round = currentRound;
        uint256 len = members.length;
        uint256 missingCount = len - contributedCountThisRound[round];
        missing = new address[](missingCount);
        uint256 j;
        for (uint256 i; i < len; ++i) {
            address m = members[i];
            if (!contributedThisRound[round][m]) {
                missing[j++] = m;
            }
        }
    }

    function hasContributed(uint256 round, address member) external view returns (bool) {
        return contributedThisRound[round][member];
    }
}
