const { expect } = require("chai");
const {
  anyValue
} = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

describe("CopyrightRegistry", function () {
  it("registers and queries a record", async function () {
    const [owner] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("CopyrightRegistry");
    const c = await Factory.deploy();
    await c.waitForDeployment();

    const cid = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi";
    const fileSha256 =
      "0x1111111111111111111111111111111111111111111111111111111111111111";
    const name = "script.txt";

    const fingerprint = await c.register.staticCall(cid, fileSha256, name);
    await expect(c.register(cid, fileSha256, name))
      .to.emit(c, "Registered")
      .withArgs(fingerprint, owner.address, cid, fileSha256, name, anyValue);

    const rec = await c.getRecord(fingerprint);
    expect(rec.owner).to.equal(owner.address);
    expect(rec.cid).to.equal(cid);
    expect(rec.fileSha256).to.equal(fileSha256);
    expect(rec.name).to.equal(name);

    const list = await c.getMyFingerprints();
    expect(list.length).to.equal(1);
    expect(list[0]).to.equal(fingerprint);
  });

  it("prevents duplicate registration by CID fingerprint", async function () {
    const Factory = await ethers.getContractFactory("CopyrightRegistry");
    const c = await Factory.deploy();
    await c.waitForDeployment();

    const cid = "bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi";
    const fileSha256 =
      "0x2222222222222222222222222222222222222222222222222222222222222222";

    await c.register(cid, fileSha256, "a");
    await expect(c.register(cid, fileSha256, "b")).to.be.revertedWith(
      "Already registered"
    );
  });
});
