#!/bin/bash

# Script to apply activity logbook migrations
echo "🚀 Applying Activity Logbook Migrations..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker Desktop first."
    echo "   Then run: npx supabase start"
    exit 1
fi

# Check if Supabase is running
if ! npx supabase status > /dev/null 2>&1; then
    echo "🔄 Starting Supabase..."
    npx supabase start
fi

# Apply migrations
echo "📦 Applying database migrations..."
npx supabase db push

if [ $? -eq 0 ]; then
    echo "✅ Migrations applied successfully!"
    echo ""
    echo "🎉 Your activity logbook now supports:"
    echo "   • Individual activity deletion"
    echo "   • Individual activity timestamps"
    echo "   • Better performance and data integrity"
    echo ""
    echo "🔄 The component will automatically detect the new structure"
    echo "   and work with both old and new data formats."
else
    echo "❌ Migration failed. Please check the error messages above."
    exit 1
fi
