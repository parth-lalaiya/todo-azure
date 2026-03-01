import { BlobServiceClient } from '@azure/storage-blob';
import { azureResources } from './authConfig';
import { v4 as uuidv4 } from 'uuid';

let containerClient = null;

export function initBlobStorage() {
  const { blobStorageUrl, blobSasToken, blobContainerName } = azureResources;
  if (!blobStorageUrl || !blobSasToken) {
    throw new Error('Blob Storage URL and SAS token are required');
  }

  const blobServiceClient = new BlobServiceClient(`${blobStorageUrl}?${blobSasToken}`);
  containerClient = blobServiceClient.getContainerClient(blobContainerName);
}

export async function uploadPhoto(file, onProgress) {
  if (!containerClient) {
    throw new Error('Blob storage not initialized');
  }

  const ext = file.name.split('.').pop();
  const blobName = `${uuidv4()}.${ext}`;
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  await blockBlobClient.uploadData(file, {
    blobHTTPHeaders: { blobContentType: file.type },
    onProgress: onProgress
      ? (ev) => onProgress({ loadedBytes: ev.loadedBytes, totalBytes: file.size })
      : undefined,
  });

  return {
    name: file.name,
    blobName,
    url: blockBlobClient.url.split('?')[0], // URL without SAS token
  };
}

export async function getPhotoUrl(blobName) {
  if (!containerClient) {
    throw new Error('Blob storage not initialized');
  }
  // Build URL manually to avoid double-SAS from the SDK client URL
  const { blobStorageUrl, blobSasToken, blobContainerName } = azureResources;
  return `${blobStorageUrl}/${blobContainerName}/${blobName}?${blobSasToken}`;
}

/**
 * Generate a display-ready src URL for a photo object.
 * Works for both Azure blobs (blobName) and localStorage fallback (dataUrl).
 */
export function getPhotoSrc(photo) {
  if (!photo) return '';
  // If we have a blobName, always build a fresh URL with current SAS token
  if (photo.blobName) {
    const { blobStorageUrl, blobSasToken, blobContainerName } = azureResources;
    if (blobStorageUrl && blobSasToken) {
      return `${blobStorageUrl}/${blobContainerName}/${photo.blobName}?${blobSasToken}`;
    }
  }
  // Fallback: stored url or base64 dataUrl
  return photo.url || photo.dataUrl || '';
}

export async function setupBlobContainer() {
  const { blobStorageUrl, blobSasToken, blobContainerName } = azureResources;
  if (!blobStorageUrl || !blobSasToken) {
    throw new Error('Blob Storage URL and SAS token are required');
  }

  const blobServiceClient = new BlobServiceClient(`${blobStorageUrl}?${blobSasToken}`);
  const client = blobServiceClient.getContainerClient(blobContainerName);

  // Create container if not exists
  try {
    await client.createIfNotExists({ access: 'blob' });
  } catch (e) {
    // Container might already exist or SAS might not have create permissions
    console.warn('Container create attempt:', e.message);
  }

  containerClient = client;
  return true;
}
