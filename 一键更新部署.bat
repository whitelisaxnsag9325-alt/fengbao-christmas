@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ================================================
echo   3D逢宝圣诞树 - 一键更新并部署到 GitHub Pages
echo ================================================
echo.

where git >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Git，请先安装 Git 后重试。
  echo.
  pause
  exit /b 1
)

if not exist ".git" (
  echo [错误] 当前目录尚未初始化 Git 仓库。
  echo.
  pause
  exit /b 1
)

for /f "delims=" %%i in ('git status --porcelain') do set "HAS_CHANGES=1"

if not defined HAS_CHANGES goto CHECK_AHEAD

echo 检测到以下文件有变动：
echo ------------------------------------------------
git status --short
echo ------------------------------------------------
echo.
set "MSG="
set /p "MSG=请输入本次更新说明（直接按回车自动使用时间戳）: "

if "%MSG%"=="" (
  for /f "delims=" %%t in ('powershell -NoProfile -Command "Get-Date -Format 'yyyy-MM-dd HH:mm'"') do set "NOW=%%t"
  set "MSG=Update %NOW%"
)

echo.
echo [1/2] 正在暂存并提交改动 ("%MSG%") ...
git add -A
if errorlevel 1 goto FAIL_GIT

git commit -m "%MSG%"
if errorlevel 1 goto FAIL_GIT
goto DO_PUSH

:CHECK_AHEAD
set "AHEAD=0"
for /f "delims=" %%c in ('git rev-list --count origin/main..HEAD 2^>nul') do set "AHEAD=%%c"
if "%AHEAD%"=="0" (
  echo 当前没有检测到新的文件变动，线上已是最新版本！
  echo.
  echo 在线访问地址：
  echo https://whitelisaxnsag9325-alt.github.io/fengbao-christmas/
  echo.
  pause
  exit /b 0
)
echo 检测到 %AHEAD% 条尚未推送的本地提交，准备推送...
echo.

:DO_PUSH
echo [2/2] 正在推送到 GitHub (origin/main) ...
git push -u origin main
if errorlevel 1 goto FAIL_PUSH

echo.
echo ================================================
echo   更新成功！已推送至 GitHub 仓库
echo ================================================
echo GitHub Pages 将在 1~2 分钟内自动刷新生效：
echo https://whitelisaxnsag9325-alt.github.io/fengbao-christmas/
echo.
pause
exit /b 0

:FAIL_GIT
echo.
echo [失败] Git 暂存或提交出错，请检查上方提示信息。
echo.
pause
exit /b 1

:FAIL_PUSH
echo.
echo [失败] 推送到 GitHub 失败，请检查网络连接或代理后重试。
echo.
pause
exit /b 1
