import { defineConfig } from 'wxt';

export default defineConfig({
    srcDir: 'src',
    modules: ['@wxt-dev/module-react'],
    manifest: {
        "manifest_version": 3,
        "name": "Relve",
        "version": "1.0",
        "permissions": [
            "activeTab", 
            "scripting"
        ]
    }
});