# Briefed Assets

This directory contains app assets. Replace these placeholder files with actual assets:

## Required Assets

1. **icon.png** (1024x1024)
   - App icon for iOS and Android
   - Should be a square image with the Briefed logo
   - Brand color: #1A56DB

2. **adaptive-icon.png** (1024x1024)
   - Android adaptive icon foreground
   - Should have a transparent background
   - Icon centered with safe margins

3. **splash.png** (1284x2778 or similar)
   - Splash screen shown while app loads
   - Brand color background: #1A56DB
   - Briefed logo centered

4. **favicon.png** (48x48)
   - Web favicon (if building for web)

## Design Guidelines

- Use the brand color #1A56DB as primary
- Keep designs simple and recognizable at small sizes
- Test adaptive icons on various Android backgrounds
- Ensure splash screen looks good on different screen sizes

## Generating Icons

After creating the base icon, use:

```bash
npx expo-optimize
```

This will generate all required sizes from your source images.
