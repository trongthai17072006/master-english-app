$file = "$env:USERPROFILE\.gemini\antigravity\scratch\master-english-app\src\pages\TranslationDeskPage.tsx"
[System.IO.File]::WriteAllText($file, (Get-Clipboard -Raw), [System.Text.UTF8Encoding]::new($false))
cd "$env:USERPROFILE\.gemini\antigravity\scratch\master-english-app"
git add src/pages/TranslationDeskPage.tsx
git commit -m "ghim ban phim an va sua dong bo cloud ban bien dich"
git push origin main