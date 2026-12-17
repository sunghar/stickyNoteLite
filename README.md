# stickyNoteLite 1.1.0

Windows 桌面便签。笔记、窗口位置和样式保存在程序旁边的 `data.json`，不上传。

## 开发

```powershell
pnpm install
pnpm start
pnpm run package
```

`pnpm run package` 在 `outputs\stickyNote-win32-x64` 生成可运行目录，并在 `outputs\stickyNote-win32-x64.zip` 生成压缩包。

## 安装

在项目目录用管理员身份运行：

```powershell
powershell -ExecutionPolicy Bypass -File .\install.ps1
```

脚本会先编译，再安装到 `C:\Program Files\stickyNoteLite`，并把 `stickyNote.exe` 写入当前用户的开机启动项。

配置文件是安装目录里的 `data.json`，和 `stickyNote.exe` 放在一起。再次安装不会覆盖已经存在的 `data.json`。安装目录会授予当前用户写入权限，这样开机启动时也能保存笔记和窗口位置。
