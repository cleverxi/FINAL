import { create } from "ipfs-http-client";
import Web3 from "web3";
import "./style.css";
import { loadContractConfig } from "./contract";

type RecordStruct = {
  owner: string;
  timestamp: bigint;
  cid: string;
  fileSha256: string;
  name: string;
};

type ProofDraft = {
  fileName: string;
  fileSha256: string;
  cid: string;
  fingerprint: string;
};

declare global {
  interface Window {
    ethereum?: unknown;
  }
}

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("#app not found");

app.innerHTML = `
  <div class="container">
    <div class="topbar">
      <div class="brand">
        <h1>去中心化版权存证系统</h1>
        <p>文件上 IPFS 得到 CID（内容哈希），并把存证信息写入以太坊合约，做到可验证、可追溯、不可篡改。</p>
        <div class="badges">
          <span class="badge"><span id="walletDot" class="dot"></span><span id="walletText">钱包：未连接</span></span>
          <span class="badge"><span id="chainDot" class="dot"></span><span id="chainText">网络：未知</span></span>
          <span class="badge"><span class="dot ok"></span><span id="contractText">合约：未加载</span></span>
        </div>
      </div>
      <div style="display:flex; gap:10px; align-items:flex-start; flex-wrap:wrap;">
        <button id="connectBtn">连接钱包</button>
        <button id="copyAccountBtn" class="secondary" disabled>复制地址</button>
      </div>
    </div>

    <div class="row">
      <div class="card">
        <div class="cardTitle">
          <div style="font-weight: 800;">存证</div>
          <div class="muted">IPFS + 智能合约</div>
        </div>

        <div class="split">
          <div>
            <div class="field">
              <label>IPFS API（默认本机）</label>
              <input id="ipfsApi" value="http://127.0.0.1:5001/api/v0" />
            </div>
            <div class="field">
              <label>选择剧本文件</label>
              <input id="fileInput" type="file" />
            </div>
            <div class="field">
              <label>作品名称（可选）</label>
              <input id="nameInput" placeholder="例如：第一幕·初稿" />
            </div>
            <div class="actions">
              <button id="uploadBtn" disabled>上传到IPFS并上链</button>
              <button id="myListBtn" class="secondary" disabled>拉取我的存证</button>
            </div>
          </div>

          <div>
            <div class="toolbar">
              <div class="toolbarLeft">
                <span class="pill"><span class="dot ok"></span>数字指纹：keccak256(CID)</span>
                <span class="pill"><span class="dot ok"></span>文件哈希：SHA-256</span>
              </div>
              <div style="display:flex; gap:10px; flex-wrap:wrap;">
                <button id="copyFpBtn" class="ghost" disabled>复制 Fingerprint</button>
                <button id="copyCidBtn" class="ghost" disabled>复制 CID</button>
              </div>
            </div>

            <div class="kv">
              <div class="k">CID</div>
              <div class="v mono" id="cidText">-</div>

              <div class="k">Fingerprint</div>
              <div class="v mono" id="fpText">-</div>

              <div class="k">SHA-256</div>
              <div class="v mono" id="shaText">-</div>

              <div class="k">IPFS Link</div>
              <div class="v"><a id="ipfsLink" href="#" target="_blank" rel="noreferrer">-</a></div>
            </div>

            <div class="actions">
              <button id="p2pConnectBtn" class="secondary">加入P2P频道</button>
              <button id="p2pPublishBtn" disabled>广播本次存证</button>
            </div>
            <div class="field">
              <label>P2P频道（IPFS PubSub）</label>
              <input id="p2pTopic" value="copyright-proof-room" />
            </div>
            <div class="field">
              <label>频道消息</label>
              <pre id="p2pOut">未加入频道</pre>
            </div>
          </div>
        </div>

        <div style="margin-top: 14px;">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
            <div class="muted">我的存证列表（点击可自动填入查询）</div>
            <button id="clearListBtn" class="ghost" disabled>清空</button>
          </div>
          <div class="list" id="myList"></div>
        </div>
      </div>

      <div class="card">
        <div class="cardTitle">
          <div style="font-weight: 800;">查询</div>
          <div class="muted">按 Fingerprint 查询链上记录</div>
        </div>
        <div class="field">
          <label>Fingerprint（bytes32，例如 0xabc...）</label>
          <input id="fpInput" placeholder="0x..." />
        </div>
        <div class="actions">
          <button id="queryBtn" disabled>查询</button>
          <button id="copyQueryBtn" class="secondary" disabled>复制结果JSON</button>
        </div>
        <div class="kv">
          <div class="k">Owner</div>
          <div class="v mono" id="qOwner">-</div>
          <div class="k">Time</div>
          <div class="v" id="qTime">-</div>
          <div class="k">CID</div>
          <div class="v mono" id="qCid">-</div>
          <div class="k">SHA-256</div>
          <div class="v mono" id="qSha">-</div>
          <div class="k">Name</div>
          <div class="v" id="qName">-</div>
        </div>
        <div class="field" style="margin-top: 14px;">
          <label>原始结果（JSON）</label>
          <pre id="queryOut">等待操作…</pre>
        </div>
      </div>
    </div>
  </div>
  <div class="toast" id="toast"></div>
`;

const connectBtn = document.querySelector<HTMLButtonElement>("#connectBtn")!;
const copyAccountBtn =
  document.querySelector<HTMLButtonElement>("#copyAccountBtn")!;
const uploadBtn = document.querySelector<HTMLButtonElement>("#uploadBtn")!;
const queryBtn = document.querySelector<HTMLButtonElement>("#queryBtn")!;
const copyQueryBtn =
  document.querySelector<HTMLButtonElement>("#copyQueryBtn")!;
const myListBtn = document.querySelector<HTMLButtonElement>("#myListBtn")!;
const clearListBtn =
  document.querySelector<HTMLButtonElement>("#clearListBtn")!;

const ipfsApi = document.querySelector<HTMLInputElement>("#ipfsApi")!;
const fileInput = document.querySelector<HTMLInputElement>("#fileInput")!;
const nameInput = document.querySelector<HTMLInputElement>("#nameInput")!;

const fpInput = document.querySelector<HTMLInputElement>("#fpInput")!;

const queryOut = document.querySelector<HTMLPreElement>("#queryOut")!;
const toast = document.querySelector<HTMLDivElement>("#toast")!;

const walletDot = document.querySelector<HTMLSpanElement>("#walletDot")!;
const walletText = document.querySelector<HTMLSpanElement>("#walletText")!;
const chainDot = document.querySelector<HTMLSpanElement>("#chainDot")!;
const chainText = document.querySelector<HTMLSpanElement>("#chainText")!;
const contractText = document.querySelector<HTMLSpanElement>("#contractText")!;

const cidText = document.querySelector<HTMLDivElement>("#cidText")!;
const fpText = document.querySelector<HTMLDivElement>("#fpText")!;
const shaText = document.querySelector<HTMLDivElement>("#shaText")!;
const ipfsLink = document.querySelector<HTMLAnchorElement>("#ipfsLink")!;
const copyFpBtn = document.querySelector<HTMLButtonElement>("#copyFpBtn")!;
const copyCidBtn = document.querySelector<HTMLButtonElement>("#copyCidBtn")!;

const myList = document.querySelector<HTMLDivElement>("#myList")!;

const p2pConnectBtn =
  document.querySelector<HTMLButtonElement>("#p2pConnectBtn")!;
const p2pPublishBtn =
  document.querySelector<HTMLButtonElement>("#p2pPublishBtn")!;
const p2pTopic = document.querySelector<HTMLInputElement>("#p2pTopic")!;
const p2pOut = document.querySelector<HTMLPreElement>("#p2pOut")!;

const qOwner = document.querySelector<HTMLDivElement>("#qOwner")!;
const qTime = document.querySelector<HTMLDivElement>("#qTime")!;
const qCid = document.querySelector<HTMLDivElement>("#qCid")!;
const qSha = document.querySelector<HTMLDivElement>("#qSha")!;
const qName = document.querySelector<HTMLDivElement>("#qName")!;

function hexFromBytes(bytes: Uint8Array): string {
  let out = "0x";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

async function sha256Hex(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return hexFromBytes(new Uint8Array(digest));
}

function assertHexBytes32(x: string): string {
  if (!/^0x[0-9a-fA-F]{64}$/.test(x)) throw new Error("Invalid bytes32");
  return x;
}

function shortHex(x: string, left = 6, right = 4): string {
  if (x.length <= left + right + 2) return x;
  return `${x.slice(0, left)}…${x.slice(-right)}`;
}

async function copyText(text: string) {
  await navigator.clipboard.writeText(text);
  showToast("已复制到剪贴板");
}

let toastTimer: number | null = null;
function showToast(text: string) {
  toast.textContent = text;
  toast.classList.add("show");
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("show");
  }, 2200);
}

function setWalletStatus(
  status: "off" | "ok" | "warn" | "err",
  text: string
) {
  walletText.textContent = text;
  walletDot.className =
    status === "ok"
      ? "dot ok"
      : status === "warn"
        ? "dot warn"
        : status === "err"
          ? "dot err"
          : "dot";
}

function setChainStatus(
  status: "off" | "ok" | "warn" | "err",
  text: string
) {
  chainText.textContent = text;
  chainDot.className =
    status === "ok"
      ? "dot ok"
      : status === "warn"
        ? "dot warn"
        : status === "err"
          ? "dot err"
          : "dot";
}

async function connectWallet(): Promise<{
  web3: Web3;
  account: string;
  contract: any;
  chainId: number;
  expectedChainId: number;
  contractAddress: string;
}> {
  if (!window.ethereum) throw new Error("未检测到钱包插件（MetaMask）");

  const web3 = new Web3(window.ethereum as any);
  const config = await loadContractConfig();

  const accounts = (await web3.eth.requestAccounts()) as string[];
  const account = accounts[0];
  const chainId = Number(await web3.eth.getChainId());

  const contract = new web3.eth.Contract(config.abi as any, config.address);

  return {
    web3,
    account,
    contract,
    chainId,
    expectedChainId: config.chainId,
    contractAddress: config.address
  };
}

let session:
  | Awaited<ReturnType<typeof connectWallet>>
  | null = null;

let latestProof: ProofDraft | null = null;
let latestQueryJson = "";
let p2pSubscribed = false;
let p2pClient: any | null = null;
let p2pHandler: ((msg: any) => void) | null = null;

connectBtn.onclick = async () => {
  try {
    setWalletStatus("warn", "钱包：连接中…");
    session = await connectWallet();

    connectBtn.textContent = `已连接：${session.account.slice(
      0,
      6
    )}…${session.account.slice(-4)}`;
    copyAccountBtn.disabled = false;
    uploadBtn.disabled = false;
    queryBtn.disabled = false;
    myListBtn.disabled = false;
    clearListBtn.disabled = false;

    if (session.chainId !== session.expectedChainId) {
      setWalletStatus("ok", `钱包：${shortHex(session.account, 8, 6)}`);
      setChainStatus(
        "warn",
        `网络：${session.chainId}（合约在 ${session.expectedChainId}）`
      );
      showToast("当前钱包网络与合约部署网络不一致");
    } else {
      setWalletStatus("ok", `钱包：${shortHex(session.account, 8, 6)}`);
      setChainStatus("ok", `网络：${session.chainId}`);
    }

    contractText.textContent = `合约：${shortHex(session.contractAddress, 10, 6)}`;
  } catch (e: any) {
    setWalletStatus("err", "钱包：连接失败");
    setChainStatus("off", "网络：未知");
    showToast(e?.message ?? String(e));
  }
};

copyAccountBtn.onclick = async () => {
  try {
    if (!session) throw new Error("请先连接钱包");
    await copyText(session.account);
  } catch (e: any) {
    showToast(e?.message ?? String(e));
  }
};

copyFpBtn.onclick = async () => {
  try {
    if (!latestProof) throw new Error("暂无 Fingerprint");
    await copyText(latestProof.fingerprint);
  } catch (e: any) {
    showToast(e?.message ?? String(e));
  }
};

copyCidBtn.onclick = async () => {
  try {
    if (!latestProof) throw new Error("暂无 CID");
    await copyText(latestProof.cid);
  } catch (e: any) {
    showToast(e?.message ?? String(e));
  }
};

uploadBtn.onclick = async () => {
  try {
    if (!session) throw new Error("请先连接钱包");
    const file = fileInput.files?.[0];
    if (!file) throw new Error("请选择文件");

    const client = create({ url: ipfsApi.value.trim() }) as any;
    showToast("计算 SHA-256 中…");
    const fileSha256 = await sha256Hex(file);

    showToast("上传到 IPFS 中…");
    const added = await client.add(file);
    const cid = added.cid.toString();

    const fingerprint = session.web3.utils.keccak256(cid);
    if (!fingerprint) throw new Error("Fingerprint 生成失败");

    latestProof = {
      fileName: file.name,
      fileSha256,
      cid,
      fingerprint
    };

    cidText.textContent = cid;
    fpText.textContent = fingerprint;
    shaText.textContent = fileSha256;
    ipfsLink.textContent = `https://ipfs.io/ipfs/${cid}`;
    ipfsLink.href = `https://ipfs.io/ipfs/${cid}`;
    copyFpBtn.disabled = false;
    copyCidBtn.disabled = false;
    p2pPublishBtn.disabled = false;

    showToast("等待钱包确认交易…");
    const receipt = await session.contract.methods
      .register(cid, fileSha256, nameInput.value ?? "")
      .send({ from: session.account });

    showToast(`已上链：${shortHex(receipt.transactionHash, 10, 6)}`);
    fpInput.value = fingerprint;
  } catch (e: any) {
    showToast(e?.message ?? String(e));
  }
};

queryBtn.onclick = async () => {
  try {
    if (!session) throw new Error("请先连接钱包");
    const fp = assertHexBytes32(fpInput.value.trim());

    const rec = (await session.contract.methods.getRecord(fp).call()) as any;
    const out: RecordStruct = {
      owner: rec.owner,
      timestamp: BigInt(rec.timestamp),
      cid: rec.cid,
      fileSha256: rec.fileSha256,
      name: rec.name
    };

    const json = {
      ...out,
      timeISO: new Date(Number(out.timestamp) * 1000).toISOString(),
      ipfsLink: `https://ipfs.io/ipfs/${out.cid}`
    };

    qOwner.textContent = out.owner;
    qTime.textContent = json.timeISO;
    qCid.textContent = out.cid;
    qSha.textContent = out.fileSha256;
    qName.textContent = out.name || "-";

    latestQueryJson = JSON.stringify(json, null, 2);
    queryOut.textContent = latestQueryJson;
    copyQueryBtn.disabled = false;
  } catch (e: any) {
    latestQueryJson = "";
    copyQueryBtn.disabled = true;
    queryOut.textContent = JSON.stringify(
      { error: e?.message ?? String(e) },
      null,
      2
    );
    qOwner.textContent = "-";
    qTime.textContent = "-";
    qCid.textContent = "-";
    qSha.textContent = "-";
    qName.textContent = "-";
  }
};

copyQueryBtn.onclick = async () => {
  try {
    if (!latestQueryJson) throw new Error("暂无可复制的结果");
    await copyText(latestQueryJson);
  } catch (e: any) {
    showToast(e?.message ?? String(e));
  }
};

function renderMyList(fps: string[]) {
  myList.innerHTML = "";
  if (fps.length === 0) {
    myList.innerHTML = `<div class="muted" style="padding: 10px 0;">暂无记录</div>`;
    return;
  }
  for (const fp of fps) {
    const div = document.createElement("div");
    div.className = "item";
    div.innerHTML = `
      <div class="mono" style="font-size: 13px;">${fp}</div>
      <div style="display:flex; gap:8px; align-items:center;">
        <button class="ghost" data-act="fill">查询</button>
        <button class="secondary" data-act="copy">复制</button>
      </div>
    `;
    div.querySelector<HTMLButtonElement>('button[data-act="fill"]')!.onclick =
      () => {
        fpInput.value = fp;
        showToast("已填入 Fingerprint，可直接查询");
      };
    div.querySelector<HTMLButtonElement>('button[data-act="copy"]')!.onclick =
      async () => {
        await copyText(fp);
      };
    myList.appendChild(div);
  }
}

myListBtn.onclick = async () => {
  try {
    if (!session) throw new Error("请先连接钱包");
    const fps = (await session.contract.methods.getMyFingerprints().call({
      from: session.account
    })) as string[];

    renderMyList(fps);
    showToast(`已拉取 ${fps.length} 条记录`);
  } catch (e: any) {
    showToast(e?.message ?? String(e));
  }
};

clearListBtn.onclick = () => {
  myList.innerHTML = "";
  showToast("已清空列表展示");
};

function decodePubsubData(data: any): string {
  if (typeof data === "string") return data;
  if (data instanceof Uint8Array) return new TextDecoder().decode(data);
  if (data?.data instanceof Uint8Array)
    return new TextDecoder().decode(data.data);
  return JSON.stringify(data);
}

function getTopic(): string {
  const t = p2pTopic.value.trim();
  if (!t) throw new Error("Topic 不能为空");
  return t;
}

p2pConnectBtn.onclick = async () => {
  try {
    const topic = getTopic();
    const client = create({ url: ipfsApi.value.trim() }) as any;
    p2pClient = client;

    if (p2pSubscribed) {
      showToast("已在频道内");
      return;
    }

    const msgs: string[] = [];
    const handler = (msg: any) => {
      const text = decodePubsubData(msg);
      msgs.unshift(text);
      if (msgs.length > 30) msgs.pop();
      p2pOut.textContent = msgs.join("\n\n");
    };
    p2pHandler = handler;

    await client.pubsub.subscribe(topic, handler);
    p2pSubscribed = true;
    p2pOut.textContent = `已加入频道：${topic}\n等待消息…`;
    showToast("已加入 P2P 频道");
  } catch (e: any) {
    showToast(e?.message ?? String(e));
  }
};

p2pPublishBtn.onclick = async () => {
  try {
    if (!latestProof) throw new Error("请先完成一次存证");
    const topic = getTopic();
    const client = p2pClient ?? (create({ url: ipfsApi.value.trim() }) as any);
    p2pClient = client;

    const payload = {
      type: "copyright-proof",
      chainId: session?.chainId ?? null,
      account: session?.account ?? null,
      cid: latestProof.cid,
      fingerprint: latestProof.fingerprint,
      fileSha256: latestProof.fileSha256,
      name: nameInput.value ?? "",
      timeISO: new Date().toISOString()
    };

    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    await client.pubsub.publish(topic, bytes);
    showToast("已广播到 P2P 频道");
  } catch (e: any) {
    showToast(e?.message ?? String(e));
  }
};
