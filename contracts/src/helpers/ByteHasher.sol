// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

library ByteHasher {
    /// @dev Keccak256 hash reduced into the BN254 scalar field (>> 8).
    function hashToField(bytes memory value) internal pure returns (uint256) {
        return uint256(keccak256(abi.encodePacked(value))) >> 8;
    }
}
