export type ContractConfig = {
  chainId: number;
  address: string;
  abi: unknown[];
};

export async function loadContractConfig(): Promise<ContractConfig> {
  const mod = await import("./contract.json");
  return mod.default as ContractConfig;
}

