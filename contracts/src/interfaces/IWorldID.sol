// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice World ID on-chain verifier router.
/// @dev Deployed at 0x17B354dD2595411ff79041f930e491A4Df39A278 on World Chain mainnet.
interface IWorldID {
    /// @notice Reverts if the zero-knowledge proof is invalid.
    /// @param root Merkle tree root returned from IDKit.
    /// @param groupId Semaphore group id — always `1` for Orb.
    /// @param signalHash `hashToField(abi.encodePacked(signal))`.
    /// @param nullifierHash Proof-of-uniqueness hash.
    /// @param externalNullifierHash `hashToField(encodePacked(hashToField(appId), action))`.
    /// @param proof 8-element SNARK proof.
    function verifyProof(
        uint256 root,
        uint256 groupId,
        uint256 signalHash,
        uint256 nullifierHash,
        uint256 externalNullifierHash,
        uint256[8] calldata proof
    ) external view;
}
