// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {KyeFactory} from "../src/KyeFactory.sol";
import {IWorldID} from "../src/interfaces/IWorldID.sol";
import {IPermit2} from "../src/interfaces/IPermit2.sol";

/// @notice Deploys `KyeFactory` wired to the live World ID router, Permit2, and USDC.
///
/// Required env:
///   DEPLOYER_PRIVATE_KEY, WORLD_ID_ROUTER, PERMIT2_ADDRESS, USDC_ADDRESS, APP_ID, ACTION_ID
///
/// Example:
///   forge script script/Deploy.s.sol --rpc-url worldchain --broadcast --verify
contract Deploy is Script {
    function run() external returns (address factoryAddr) {
        uint256 pk = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address worldId = vm.envAddress("WORLD_ID_ROUTER");
        address permit2 = vm.envAddress("PERMIT2_ADDRESS");
        address usdc = vm.envAddress("USDC_ADDRESS");
        string memory appId = vm.envString("APP_ID");
        string memory actionId = vm.envString("ACTION_ID");

        console.log("Deploying KyeFactory...");
        console.log("  WorldID router:", worldId);
        console.log("  Permit2:      ", permit2);
        console.log("  USDC:         ", usdc);
        console.log("  App ID:       ", appId);
        console.log("  Action ID:    ", actionId);

        vm.startBroadcast(pk);
        KyeFactory factory =
            new KyeFactory(IWorldID(worldId), IPermit2(permit2), usdc, appId, actionId);
        vm.stopBroadcast();

        factoryAddr = address(factory);
        console.log("KyeFactory deployed at:", factoryAddr);
    }
}
