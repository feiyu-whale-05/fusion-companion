-- Fusion Companion 一键安装（macOS AppleScript 入口）。
-- 双击本脚本会打开「终端」并运行 install.sh；哈希校验、冒烟门禁与平台选择
-- 的交互菜单在终端内完成（与 install.sh 同一套流程）。

on run
	set scriptsDir to POSIX path of (container of (path to me))
	set installSh to scriptsDir & "install.sh"
	if not (do shell script "test -f " & quoted form of installSh & " && echo yes || echo no") = "yes" then
		display dialog "找不到 install.sh，请从完整仓库的 scripts 目录启动。" buttons {"好"} default button 1 with icon stop
		return
	end if
	tell application "Terminal"
		activate
		do script "/bin/bash " & quoted form of installSh
	end tell
end run
