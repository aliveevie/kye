// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IWorldID} from "../../src/interfaces/IWorldID.sol";

/// @dev Test double for IWorldID: accepts any proof unless `shouldRevert` is set.
contract MockWorldID is IWorldID {
    bool public shouldRevert;

    function setShouldRevert(bool v) external {
        shouldRevert = v;
    }

    function verifyProof(
        uint256,
        uint256,
        uint256,
        uint256,
        uint256,
        uint256[8] calldata
    ) external view override {
        if (shouldRevert) revert("MockWorldID: invalid proof");
    }
}
