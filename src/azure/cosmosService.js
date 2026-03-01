import { CosmosClient } from '@azure/cosmos';
import { azureResources } from './authConfig';

let client = null;
let database = null;
let tasksContainer = null;
let groupsContainer = null;
let collectionsContainer = null;

export function initCosmos() {
  const { cosmosEndpoint, cosmosKey, cosmosDatabaseId } = azureResources;
  if (!cosmosEndpoint || !cosmosKey) {
    throw new Error('Cosmos DB endpoint and key are required');
  }

  client = new CosmosClient({ endpoint: cosmosEndpoint, key: cosmosKey });
  database = client.database(cosmosDatabaseId);
  tasksContainer = database.container(azureResources.cosmosTasksContainerId);
  groupsContainer = database.container(azureResources.cosmosGroupsContainerId);
  collectionsContainer = database.container(azureResources.cosmosCollectionsContainerId);
}

// ── Tasks ──

export async function fetchTasks(collectionId) {
  const query = collectionId
    ? { query: 'SELECT * FROM c WHERE c.collectionId = @cid ORDER BY c.createdAt DESC', parameters: [{ name: '@cid', value: collectionId }] }
    : 'SELECT * FROM c ORDER BY c.createdAt DESC';
  const { resources } = await tasksContainer.items.query(query).fetchAll();
  return resources;
}

export async function updateTask(id, updates) {
  // Upsert the full document directly — the sync middleware always provides
  // every field, so we skip the read-then-replace pattern.  This eliminates
  // a network round-trip and avoids stale-read overwrites if two updates
  // for different tasks overlap.
  const { resource } = await tasksContainer.items.upsert(updates);
  return resource;
}

// ── Groups ──

export async function fetchGroups(collectionId) {
  const query = collectionId
    ? { query: 'SELECT * FROM c WHERE c.collectionId = @cid', parameters: [{ name: '@cid', value: collectionId }] }
    : 'SELECT * FROM c';
  const { resources } = await groupsContainer.items.query(query).fetchAll();
  return resources;
}

// ── Collections ──

export async function fetchCollections() {
  const { resources } = await collectionsContainer.items
    .query('SELECT * FROM c ORDER BY c.createdAt DESC')
    .fetchAll();
  return resources;
}

export async function createCollection(collection) {
  const { resource } = await collectionsContainer.items.create(collection);
  return resource;
}

export async function updateCollection(id, updates) {
  const { resource: existing } = await collectionsContainer.item(id, id).read();
  const updated = { ...existing, ...updates };
  const { resource } = await collectionsContainer.item(id, id).replace(updated);
  return resource;
}

export async function deleteCollection(id) {
  await collectionsContainer.item(id, id).delete();
}

export async function updateGroup(id, updates) {
  // Upsert the full group document — sync middleware always sends all fields
  const { resource } = await groupsContainer.items.upsert(updates);
  return resource;
}

// ── Database Setup (run once) ──

export async function setupDatabase() {
  const { cosmosEndpoint, cosmosKey, cosmosDatabaseId } = azureResources;
  if (!cosmosEndpoint || !cosmosKey) {
    throw new Error('Cosmos DB endpoint and key are required');
  }

  const tempClient = new CosmosClient({ endpoint: cosmosEndpoint, key: cosmosKey });

  // Create database if not exists
  const { database: db } = await tempClient.databases.createIfNotExists({
    id: cosmosDatabaseId,
  });

  // Create tasks container with /id as partition key
  await db.containers.createIfNotExists({
    id: azureResources.cosmosTasksContainerId,
    partitionKey: { paths: ['/id'] },
  });

  // Create groups container with /id as partition key
  await db.containers.createIfNotExists({
    id: azureResources.cosmosGroupsContainerId,
    partitionKey: { paths: ['/id'] },
  });

  // Create collections container with /id as partition key
  await db.containers.createIfNotExists({
    id: azureResources.cosmosCollectionsContainerId,
    partitionKey: { paths: ['/id'] },
  });

  // Initialize Cosmos client
  initCosmos();

  return true;
}
