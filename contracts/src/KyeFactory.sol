// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Kye} from "./Kye.sol";
import {IWorldID} from "./interfaces/IWorldID.sol";
import {IPermit2} from "./interfaces/IPermit2.sol";

/// @title KyeFactory — deploys and indexes Kye circles.
/// @notice Holds no state beyond an index of deployed circles so the UI
///         can enumerate without an indexer.
contract KyeFactory {
    IWorldID public immutable worldId;
    IPermit2 public immutable permit2;
    address public immutable defaultAsset;
    string public appId;
    string public actionId;

    address[] public circles;
    mapping(address => bool) public isCircle;
    mapping(address => address[]) internal circlesByCreator;

    event CircleCreated(
        address indexed circle,
        address indexed creator,
        bytes32 indexed circleId,
        address asset,
        uint256 contributionAmount,
        uint256 roundDuration,
        uint256 size
    );

    constructor(
        IWorldID _worldId,
        IPermit2 _permit2,
        address _defaultAsset,
        string memory _appId,
        string memory _actionId
    ) {
        worldId = _worldId;
        permit2 = _permit2;
        defaultAsset = _defaultAsset;
        appId = _appId;
        actionId = _actionId;
    }

    /// @notice Deploy a new circle with USDC (default asset).
    function createCircle(uint256 contributionAmount, uint256 roundDuration, uint256 size, bytes32 salt)
        external
        returns (address circle)
    {
        return _createCircle(defaultAsset, contributionAmount, roundDuration, size, salt);
    }

    /// @notice Deploy a new circle with a custom ERC20.
    function createCircleWithAsset(
        address asset,
        uint256 contributionAmount,
        uint256 roundDuration,
        uint256 size,
        bytes32 salt
    ) external returns (address circle) {
        return _createCircle(asset, contributionAmount, roundDuration, size, salt);
    }

    function _createCircle(
        address asset,
        uint256 contributionAmount,
        uint256 roundDuration,
        uint256 size,
        bytes32 salt
    ) internal returns (address circle) {
        bytes32 circleId = keccak256(abi.encode(address(this), msg.sender, salt));

        Kye k = new Kye{salt: salt}(
            circleId,
            msg.sender,
            asset,
            contributionAmount,
            roundDuration,
            size,
            worldId,
            permit2,
            appId,
            actionId
        );

        circle = address(k);
        circles.push(circle);
        isCircle[circle] = true;
        circlesByCreator[msg.sender].push(circle);

        emit CircleCreated(
            circle, msg.sender, circleId, asset, contributionAmount, roundDuration, size
        );
    }

    // ------------------------------------------------------------------
    // Views
    // ------------------------------------------------------------------
    function getAllCircles() external view returns (address[] memory) {
        return circles;
    }

    function circleCount() external view returns (uint256) {
        return circles.length;
    }

    function getCirclesByCreator(address creator) external view returns (address[] memory) {
        return circlesByCreator[creator];
    }

    /// @notice Every circle `member` currently belongs to.
    /// @dev O(N*M) over all circles; fine for UI rendering with reasonable circle counts.
    function getCirclesForMember(address member) external view returns (address[] memory) {
        uint256 total = circles.length;
        address[] memory buf = new address[](total);
        uint256 n;
        for (uint256 i; i < total; ++i) {
            if (Kye(circles[i]).isMember(member)) {
                buf[n++] = circles[i];
            }
        }
        address[] memory out = new address[](n);
        for (uint256 i; i < n; ++i) {
            out[i] = buf[i];
        }
        return out;
    }
}
