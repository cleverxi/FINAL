# 去中心化版权存证系统（IPFS + Ethereum）

我做这个项目主要是因为我做剧本杀主持人有一段时间了然后想把“剧本杀作品存证”这件事做成一个真实可用的小系统：把文件内容上到 IPFS 得到 CID（内容哈希），再把 CID、文件 SHA-256、作品名称、作者地址、时间戳写进以太坊智能合约，保证数据可验证且不可篡改。前端用 Web3.js 直接和钱包交互。

## 功能点

- 上传剧本文件到 IPFS，得到 CID
- 计算文件 SHA-256（本地浏览器计算，避免依赖服务端）
- 生成唯一数字指纹 Fingerprint（bytes32）：`keccak256(CID)`
- 调用 Solidity 合约上链登记：CID / SHA-256 / name / owner / timestamp
- 查询存证记录（按 Fingerprint）
- 查询我的存证列表（按 owner 地址）
- P2P 频道（IPFS PubSub）：把本次存证信息广播给同频道的节点

## 技术栈

- 合约：Solidity + Hardhat
- 链：本地 Hardhat Network（演示/开发），可部署到 Sepolia
- 前端：Vite + TypeScript + Web3.js
- 去中心化存储：IPFS（通过 `ipfs-http-client` 连接本地 IPFS 节点）
- P2P：IPFS PubSub（底层基于 libp2p 的 GossipSub）

## 系统架构（我理解的流程）

1. 用户在浏览器选择文件
2. 浏览器计算文件 `SHA-256`
3. 文件上传到 IPFS，得到 `CID`（内容哈希）
4. 前端计算 `Fingerprint = keccak256(CID)`
5. 前端用钱包签名交易，调用合约 `register(cid, sha256, name)` 写链
6. 之后可用 Fingerprint 查询到链上记录，并通过 CID 在 IPFS 网络检索内容

```
Browser
  |-- SHA-256(file)
  |-- add(file) ---> IPFS (CID)
  |-- keccak256(CID) = fingerprint
  |-- tx register(...) ---> Ethereum Contract
                         (不可篡改存证记录)
```

## 合约设计

合约地址和 ABI 在部署后会自动写到前端配置里（见“快速开始”）。

- 合约文件：`contracts/contracts/CopyrightRegistry.sol`
- 关键结构：
  - `Record { owner, timestamp, cid, fileSha256, name }`
  - `fingerprint = keccak256(bytes(cid))`
- 防重复：同一个 CID 会得到同一个 fingerprint，重复登记会 revert
- 事件：`Registered(fingerprint, owner, cid, fileSha256, name, timestamp)`

## 前端页面说明

前端主要做三块：

- 存证：上传 IPFS + 上链登记（同时展示 CID / Fingerprint / SHA-256 / IPFS Link）
- 查询：输入 Fingerprint 查询链上记录
- P2P 频道：加入 PubSub 频道并广播“本次存证 JSON”（让同频道节点能实时看到存证信息）

前端入口：`frontend/src/main.ts`

## 快速开始（本地可跑通）

> 环境：Node.js 18+
> 注意：本项目使用 npm workspaces（根目录一个 package.json）

### 1）安装依赖

在仓库根目录执行：

```bash
npm install
```

### 2）启动本地链 + 部署合约

开两个终端：

终端 A：启动 Hardhat 本地链

```bash
npm run contracts:node
```

终端 B：部署合约到本地链（会自动生成/覆盖 `frontend/src/contract.json`）

```bash
npm run contracts:deploy:localhost
```

### 3）启动 IPFS（必须）

推荐用 IPFS Desktop，或者命令行：

```bash
ipfs daemon
```

前端默认连接：

- `http://127.0.0.1:5001/api/v0`

如果浏览器提示跨域（CORS），需要在 IPFS 节点允许前端域名（例如 `http://localhost:5173`）访问 HTTP API，然后重启 IPFS。

### 4）启动前端

```bash
npm run dev
```

打开：`http://localhost:5173/`

### 5）操作步骤（亲测有效）

1. 连接钱包（MetaMask）
2. 选择文件
3. 点击“上传到IPFS并上链”
4. 成功后会显示 CID / Fingerprint，并可复制
5. 点击“拉取我的存证”，列表里可一键填入 Fingerprint 再查询
6. 可点击“加入P2P频道”，然后“广播本次存证”把 JSON 发到频道里

## 部署到 Sepolia（可选）

在 `contracts` 目录配置环境变量：

- `SEPOLIA_RPC_URL=...`
- `PRIVATE_KEY=...`

然后部署：

```bash
npm run contracts:deploy:sepolia
```

部署脚本会把 `chainId/address/abi` 写入 `frontend/src/contract.json`，前端只要切到相同网络就能用。

## 测试与构建

合约单测：

```bash
npm run contracts:test
```

前端类型检查：

```bash
npm run typecheck
```

前端构建：

```bash
npm run build
```

## 总结

- 我独立完成了一个去中心化版权存证系统，存储层用 IPFS（CID 作为内容哈希），链上用 Solidity 合约登记存证信息，保证数据不可篡改。
- 在前端实现了文件上传、SHA-256 指纹计算、生成 Fingerprint（keccak256(CID)）、上链登记、按指纹查询与按地址查询列表等核心功能，并用 Web3.js 与 MetaMask 交互。
- 额外做了一个基于 IPFS PubSub 的 P2P 频道，用来广播存证信息，体现系统的点对点消息分发能力。

---
苏州科技大学 区块链2312 季熙隆  结课项目
2025.6
