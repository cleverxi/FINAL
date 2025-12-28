const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await ethers.getSigners();
  const network = await deployer.provider.getNetwork();

  const Factory = await ethers.getContractFactory("CopyrightRegistry");
  const contract = await Factory.deploy();
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  const artifact = await artifacts.readArtifact("CopyrightRegistry");

  const out = {
    chainId: Number(network.chainId),
    address,
    abi: artifact.abi
  };

  const outPath = path.join(
    __dirname,
    "..",
    "..",
    "frontend",
    "src",
    "contract.json"
  );
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2), "utf8");

  console.log(`Deployer: ${deployer.address}`);
  console.log(`ChainId: ${out.chainId}`);
  console.log(`Contract: ${address}`);
  console.log(`Wrote: ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

