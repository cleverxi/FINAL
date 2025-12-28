// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract CopyrightRegistry {
    struct Record {
        address owner;
        uint256 timestamp;
        string cid;
        bytes32 fileSha256;
        string name;
    }

    mapping(bytes32 => Record) private records;
    mapping(address => bytes32[]) private ownedFingerprints;

    event Registered(
        bytes32 indexed fingerprint,
        address indexed owner,
        string cid,
        bytes32 fileSha256,
        string name,
        uint256 timestamp
    );

    function register(
        string calldata cid,
        bytes32 fileSha256,
        string calldata name
    ) external returns (bytes32 fingerprint) {
        require(bytes(cid).length > 0, "CID required");

        fingerprint = keccak256(bytes(cid));
        require(records[fingerprint].timestamp == 0, "Already registered");

        records[fingerprint] = Record({
            owner: msg.sender,
            timestamp: block.timestamp,
            cid: cid,
            fileSha256: fileSha256,
            name: name
        });

        ownedFingerprints[msg.sender].push(fingerprint);

        emit Registered(
            fingerprint,
            msg.sender,
            cid,
            fileSha256,
            name,
            block.timestamp
        );
    }

    function exists(bytes32 fingerprint) external view returns (bool) {
        return records[fingerprint].timestamp != 0;
    }

    function getRecord(
        bytes32 fingerprint
    ) external view returns (Record memory) {
        require(records[fingerprint].timestamp != 0, "Not found");
        return records[fingerprint];
    }

    function getMyFingerprints() external view returns (bytes32[] memory) {
        return ownedFingerprints[msg.sender];
    }

    function getFingerprintsByOwner(
        address owner
    ) external view returns (bytes32[] memory) {
        return ownedFingerprints[owner];
    }
}

