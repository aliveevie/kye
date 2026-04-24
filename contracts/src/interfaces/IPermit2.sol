// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @notice Minimal Permit2 AllowanceTransfer interface.
/// @dev Canonical address 0x000000000022D473030F116dDEE9F6B43aC78BA3 on every chain, World Chain included.
interface IPermit2 {
    /// @notice Grant an allowance from `msg.sender` to `spender` for `token`.
    /// @param token ERC20 being approved.
    /// @param spender Recipient of the allowance.
    /// @param amount Allowance amount (uint160).
    /// @param expiration Unix timestamp the allowance expires; `0` means consume in the same tx.
    function approve(address token, address spender, uint160 amount, uint48 expiration) external;

    /// @notice Pull `amount` of `token` from `from` using an existing Permit2 allowance.
    /// @dev Caller must be the approved `spender`.
    function transferFrom(address from, address to, uint160 amount, address token) external;

    function allowance(address user, address token, address spender)
        external
        view
        returns (uint160 amount, uint48 expiration, uint48 nonce);
}
