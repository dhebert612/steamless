import {
  BlobServiceClient,
  StorageSharedKeyCredential,
} from "@azure/storage-blob";

const PRODUCTION = process.env.PRODUCTION === "true" || process.env.PRODUCTION === "1";

/**
 * Returns the BlobServiceClient for the current environment.
 * Uses Azurite (local emulator) when PRODUCTION is not set, otherwise Azure with SAS.
 */
export function getBlobServiceClient(): BlobServiceClient {
  if (PRODUCTION) {
    const sasToken = process.env.AZURE_SAS;
    const storageAccountName = process.env.AZURE_STORAGE_ACCOUNT;
    if (!sasToken || !storageAccountName) {
      throw new Error(
        "Production blob storage requires AZURE_SAS and AZURE_STORAGE_ACCOUNT"
      );
    }
    return new BlobServiceClient(
      `https://${storageAccountName}.blob.core.windows.net/?${sasToken}`
    );
  }

  const host = process.env.AZURITE_HOST ?? "127.0.0.1";
  const port = process.env.AZURITE_BLOB_PORT ?? "10000";
  const accountName = process.env.ACCOUNT_NAME ?? "devstoreaccount1";
  const accountKey =
    process.env.ACCOUNT_KEY ??
    "Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==";

  const accountUrl = `http://${host}:${port}/${accountName}`;
  const credential = new StorageSharedKeyCredential(accountName, accountKey);
  return new BlobServiceClient(accountUrl, credential);
}

/**
 * Returns the container name for the current environment.
 */
export function getBlobContainerName(): string {
  if (PRODUCTION) {
    return process.env.AZURE_BLOB_CONTAINER ?? "helloblob";
  }
  return process.env.AZURE_BLOB_CONTAINER ?? "steamlessblob";
}

/**
 * Returns the base URL for blob access (for building full blob URLs).
 * In development this points at Azurite; in production at Azure.
 */
export function getBlobBaseUrl(): string {
  if (PRODUCTION) {
    const storageAccountName = process.env.AZURE_STORAGE_ACCOUNT;
    const containerName = getBlobContainerName();
    if (!storageAccountName) {
      throw new Error("Production requires AZURE_STORAGE_ACCOUNT");
    }
    return `https://${storageAccountName}.blob.core.windows.net/${containerName}`;
  }

  const host = process.env.AZURITE_HOST ?? "127.0.0.1";
  const port = process.env.AZURITE_BLOB_PORT ?? "10000";
  const accountName = process.env.ACCOUNT_NAME ?? "devstoreaccount1";
  const containerName = getBlobContainerName();
  return `http://${host}:${port}/${accountName}/${containerName}`;
}
