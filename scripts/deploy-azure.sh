#!/bin/bash
# ============================================================
# Deploy to Azure Static Website (on existing storage account)
# Run: ./scripts/deploy-azure.sh
# Prerequisites: az login, npm installed, .env configured
# ============================================================

set -e

RESOURCE_GROUP="todo-app-rg"
STORAGE_ACCOUNT="todoappblobb05c57a2"

echo ""
echo "🚀 Deploying Todo App to Azure Static Website"
echo "==============================================="
echo ""

# ── Check Azure CLI login ──
echo "📋 Checking Azure CLI login..."
ACCOUNT=$(az account show --query name -o tsv 2>/dev/null || true)
if [ -z "$ACCOUNT" ]; then
  echo "❌ Not logged in. Run 'az login' first."
  exit 1
fi
echo "✅ Logged in to: $ACCOUNT"
echo ""

# ── 1. Build the app ──
echo "1/4 Building the app..."
npm run build
echo "     ✅ Build complete"
echo ""

# ── 2. Enable static website hosting ──
echo "2/4 Enabling static website hosting on storage account..."
az storage blob service-properties update \
  --account-name "$STORAGE_ACCOUNT" \
  --static-website \
  --index-document index.html \
  --404-document index.html \
  --output none
echo "     ✅ Static website enabled (SPA fallback to index.html)"
echo ""

# ── 3. Upload dist/ to $web container with caching ──
echo "3/4 Uploading build files to \$web container..."

# Upload hashed assets (JS/CSS) with long-term immutable cache
az storage blob upload-batch \
  --account-name "$STORAGE_ACCOUNT" \
  --source dist/assets \
  --destination '$web/assets' \
  --overwrite \
  --content-cache-control "public, max-age=31536000, immutable" \
  --output none

# Upload index.html with no-cache (so new deployments pick up immediately)
az storage blob upload \
  --account-name "$STORAGE_ACCOUNT" \
  --container-name '$web' \
  --file dist/index.html \
  --name index.html \
  --overwrite \
  --content-cache-control "no-cache" \
  --output none

echo "     ✅ Files uploaded (with cache headers)"
echo ""

# ── 4. Configure CORS ──
echo "4/4 Configuring CORS..."

# Get the static website URL
SITE_URL=$(az storage account show \
  --name "$STORAGE_ACCOUNT" \
  --resource-group "$RESOURCE_GROUP" \
  --query "primaryEndpoints.web" -o tsv)
# Remove trailing slash
SITE_URL="${SITE_URL%/}"

# CORS on blob storage (for photo access)
az storage cors clear \
  --account-name "$STORAGE_ACCOUNT" \
  --services b \
  --output none 2>/dev/null || true

az storage cors add \
  --account-name "$STORAGE_ACCOUNT" \
  --services b \
  --methods GET HEAD PUT OPTIONS \
  --origins "$SITE_URL" \
  --allowed-headers '*' \
  --exposed-headers '*' \
  --max-age 3600 \
  --output none
echo "     ✅ Blob Storage CORS configured"

# CORS on Cosmos DB
COSMOS_ACCOUNT="todoappcosmos11a3849f"
az resource update \
  --resource-group "$RESOURCE_GROUP" \
  --name "$COSMOS_ACCOUNT" \
  --resource-type "Microsoft.DocumentDB/databaseAccounts" \
  --set "properties.cors=[{\"allowedOrigins\":\"$SITE_URL\"}]" \
  --output none
echo "     ✅ Cosmos DB CORS configured"

echo ""
echo "==========================================="
echo "🎉 Deployed successfully!"
echo ""
echo "🌐 Website URL: $SITE_URL"
echo "==========================================="
echo ""
