// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "forge-std/Test.sol";
import {Kye} from "../src/Kye.sol";
import {KyeFactory} from "../src/KyeFactory.sol";
import {IWorldID} from "../src/interfaces/IWorldID.sol";
import {IPermit2} from "../src/interfaces/IPermit2.sol";
import {MockWorldID} from "./mocks/MockWorldID.sol";
import {MockPermit2} from "./mocks/MockPermit2.sol";
import {MockUSDC} from "./mocks/MockUSDC.sol";

contract KyeTest is Test {
    KyeFactory factory;
    MockWorldID worldId;
    MockPermit2 permit2;
    MockUSDC usdc;

    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address carol = makeAddr("carol");

    uint256 constant AMOUNT = 1_000_000; // 1 USDC (6 decimals)
    uint256 constant ROUND = 7 days;
    uint256 constant SIZE = 3;

    string constant APP_ID = "app_test_0000000000000000000000";
    string constant ACTION_ID = "join-circle";

    function setUp() public {
        worldId = new MockWorldID();
        permit2 = new MockPermit2();
        usdc = new MockUSDC();

        factory = new KyeFactory(
            IWorldID(address(worldId)),
            IPermit2(address(permit2)),
            address(usdc),
            APP_ID,
            ACTION_ID
        );

        // Fund members and pre-approve Permit2 at the token level
        // (mirrors World App's default behaviour on World Chain).
        address[3] memory users = [alice, bob, carol];
        for (uint256 i; i < users.length; ++i) {
            usdc.mint(users[i], 100e6);
            vm.prank(users[i]);
            usdc.approve(address(permit2), type(uint256).max);
        }
    }

    // ------------------------------------------------------------------
    function _createCircle() internal returns (Kye) {
        vm.prank(alice);
        address addr = factory.createCircle(AMOUNT, ROUND, SIZE, bytes32(uint256(1)));
        return Kye(addr);
    }

    function _join(Kye k, address who, uint256 nullifier) internal {
        vm.prank(who);
        uint256[8] memory proof;
        k.join(0, nullifier, proof);
    }

    function _contribute(Kye k, address who) internal {
        vm.startPrank(who);
        permit2.approve(address(usdc), address(k), uint160(AMOUNT), 0);
        k.contribute();
        vm.stopPrank();
    }

    // ------------------------------------------------------------------
    function testCreateCircleIndexed() public {
        Kye k = _createCircle();
        assertTrue(factory.isCircle(address(k)));
        assertEq(factory.circleCount(), 1);
        assertEq(factory.getCirclesByCreator(alice).length, 1);
        assertEq(uint8(k.state()), uint8(Kye.State.Forming));
    }

    function testJoinFillsCircleAndActivates() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        _join(k, bob, 0xB);
        assertEq(uint8(k.state()), uint8(Kye.State.Forming));
        _join(k, carol, 0xC);
        assertEq(uint8(k.state()), uint8(Kye.State.Active));
        assertEq(k.getMembers().length, 3);
    }

    function testJoinRevertsOnReplay() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        vm.expectRevert(Kye.InvalidNullifier.selector);
        _join(k, bob, 0xA); // same nullifier
    }

    function testJoinRevertsWhenAlreadyMember() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        vm.expectRevert(Kye.AlreadyMember.selector);
        _join(k, alice, 0xA1);
    }

    function testJoinRevertsWhenFull() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        _join(k, bob, 0xB);
        _join(k, carol, 0xC);
        address dave = makeAddr("dave");
        vm.expectRevert(Kye.NotForming.selector);
        _join(k, dave, 0xD);
    }

    function testJoinRevertsOnInvalidProof() public {
        Kye k = _createCircle();
        worldId.setShouldRevert(true);
        vm.prank(alice);
        uint256[8] memory proof;
        vm.expectRevert("MockWorldID: invalid proof");
        k.join(0, 0xA, proof);
    }

    // ------------------------------------------------------------------
    function testContributeRevertsIfNotActive() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        vm.prank(alice);
        vm.expectRevert(Kye.NotActive.selector);
        k.contribute();
    }

    function testContributeRevertsIfNotMember() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        _join(k, bob, 0xB);
        _join(k, carol, 0xC);
        address outsider = makeAddr("outsider");
        vm.prank(outsider);
        vm.expectRevert(Kye.NotMember.selector);
        k.contribute();
    }

    function testContributePullsViaPermit2() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        _join(k, bob, 0xB);
        _join(k, carol, 0xC);

        uint256 bal0 = usdc.balanceOf(alice);
        _contribute(k, alice);
        assertEq(usdc.balanceOf(alice), bal0 - AMOUNT);
        assertEq(usdc.balanceOf(address(k)), AMOUNT);
        assertTrue(k.hasContributed(0, alice));
    }

    function testContributeRevertsOnDouble() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        _join(k, bob, 0xB);
        _join(k, carol, 0xC);
        _contribute(k, alice);
        vm.startPrank(alice);
        permit2.approve(address(usdc), address(k), uint160(AMOUNT), 0);
        vm.expectRevert(Kye.AlreadyContributed.selector);
        k.contribute();
        vm.stopPrank();
    }

    // ------------------------------------------------------------------
    function testClaimPayoutRevertsIfNotRecipient() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        _join(k, bob, 0xB);
        _join(k, carol, 0xC);
        _contribute(k, alice);
        _contribute(k, bob);
        _contribute(k, carol);
        vm.prank(bob);
        vm.expectRevert(Kye.NotRecipient.selector);
        k.claimPayout();
    }

    function testClaimPayoutRevertsIfContributionsIncomplete() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        _join(k, bob, 0xB);
        _join(k, carol, 0xC);
        _contribute(k, alice);
        _contribute(k, bob);
        vm.prank(alice);
        vm.expectRevert(Kye.ContributionsIncomplete.selector);
        k.claimPayout();
    }

    function testClaimPayoutTransfersPotAndAdvances() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        _join(k, bob, 0xB);
        _join(k, carol, 0xC);
        _contribute(k, alice);
        _contribute(k, bob);
        _contribute(k, carol);

        uint256 bal0 = usdc.balanceOf(alice);
        vm.prank(alice);
        k.claimPayout();
        assertEq(usdc.balanceOf(alice), bal0 + AMOUNT * SIZE);
        assertEq(k.currentRound(), 1);
        assertEq(uint8(k.state()), uint8(Kye.State.Active));
    }

    function testFullLoopCompletes() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        _join(k, bob, 0xB);
        _join(k, carol, 0xC);

        address[3] memory order = [alice, bob, carol];

        for (uint256 r; r < SIZE; ++r) {
            _contribute(k, alice);
            _contribute(k, bob);
            _contribute(k, carol);
            uint256 bal0 = usdc.balanceOf(order[r]);
            vm.prank(order[r]);
            k.claimPayout();
            assertEq(usdc.balanceOf(order[r]), bal0 + AMOUNT * SIZE);
        }

        assertEq(uint8(k.state()), uint8(Kye.State.Completed));
        assertEq(k.currentRound(), SIZE);

        // Post-completion: contribute reverts
        vm.prank(alice);
        vm.expectRevert(Kye.NotActive.selector);
        k.contribute();
    }

    function testGetRoundStatus() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        _join(k, bob, 0xB);
        _join(k, carol, 0xC);

        Kye.RoundStatus memory rs = k.getRoundStatus();
        assertEq(rs.round, 0);
        assertEq(rs.recipient, alice);
        assertEq(rs.contributedCount, 0);
        assertFalse(rs.payoutClaimable);

        _contribute(k, alice);
        _contribute(k, bob);
        rs = k.getRoundStatus();
        assertEq(rs.contributedCount, 2);
        assertFalse(rs.payoutClaimable);

        _contribute(k, carol);
        rs = k.getRoundStatus();
        assertEq(rs.contributedCount, 3);
        assertTrue(rs.payoutClaimable);
    }

    function testGetMissingContributors() public {
        Kye k = _createCircle();
        _join(k, alice, 0xA);
        _join(k, bob, 0xB);
        _join(k, carol, 0xC);
        _contribute(k, alice);

        address[] memory missing = k.getMissingContributors();
        assertEq(missing.length, 2);
        assertEq(missing[0], bob);
        assertEq(missing[1], carol);
    }

    function testGetCircleSummary() public {
        Kye k = _createCircle();
        Kye.CircleSummary memory s = k.getCircleSummary();
        assertEq(s.creator, alice);
        assertEq(s.asset, address(usdc));
        assertEq(s.contributionAmount, AMOUNT);
        assertEq(s.size, SIZE);
        assertEq(s.seatsFilled, 0);
        assertEq(uint8(s.state), uint8(Kye.State.Forming));
    }

    function testGetCirclesForMember() public {
        Kye k1 = _createCircle();
        vm.prank(bob);
        address k2 = factory.createCircle(AMOUNT, ROUND, SIZE, bytes32(uint256(2)));

        _join(k1, alice, 0xA);
        _join(Kye(k2), alice, 0xAA);

        address[] memory aliceCircles = factory.getCirclesForMember(alice);
        assertEq(aliceCircles.length, 2);
    }

    function testSameNullifierAcrossDifferentCirclesAllowed() public {
        // Each Kye has its own usedNullifiers mapping, so the same human
        // can join multiple distinct circles (uniqueness is enforced per-circle).
        Kye k1 = _createCircle();
        vm.prank(bob);
        address k2 = factory.createCircle(AMOUNT, ROUND, SIZE, bytes32(uint256(2)));

        _join(k1, alice, 0xA);
        _join(Kye(k2), alice, 0xA);
        assertTrue(k1.isMember(alice));
        assertTrue(Kye(k2).isMember(alice));
    }

    // ------------------------------------------------------------------
    function testCreatorAndCircleIdDeterministic() public {
        Kye k = _createCircle();
        bytes32 expected = keccak256(abi.encode(address(factory), alice, bytes32(uint256(1))));
        assertEq(k.circleId(), expected);
        assertEq(k.creator(), alice);
    }

    function testEventCircleCreatedEmitted() public {
        vm.expectEmit(false, true, false, false);
        emit KyeFactory.CircleCreated(
            address(0), alice, bytes32(0), address(usdc), AMOUNT, ROUND, SIZE
        );
        vm.prank(alice);
        factory.createCircle(AMOUNT, ROUND, SIZE, bytes32(uint256(42)));
    }
}
