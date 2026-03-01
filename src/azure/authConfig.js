// Azure resource configuration
// These values are populated by scripts/setup-azure.sh into .env

export const azureResources = {
  cosmosEndpoint: import.meta.env.VITE_COSMOS_ENDPOINT || '',
  cosmosKey: import.meta.env.VITE_COSMOS_KEY || '',
  cosmosDatabaseId: import.meta.env.VITE_COSMOS_DATABASE || 'tododb',
  cosmosTasksContainerId: 'tasks',
  cosmosGroupsContainerId: 'groups',
  cosmosCollectionsContainerId: 'collections',
  blobStorageUrl: import.meta.env.VITE_BLOB_STORAGE_URL || '',
  blobSasToken: import.meta.env.VITE_BLOB_SAS_TOKEN || '',
  blobContainerName: import.meta.env.VITE_BLOB_CONTAINER || 'photos',
};

// Check if Azure is configured (i.e. .env has real values from setup script)
export function isAzureConfigured() {
  return !!(azureResources.cosmosEndpoint && azureResources.cosmosKey);
}
