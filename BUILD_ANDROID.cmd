@echo off
setlocal
cd /d "%~dp0"
call npm run android:verify
if errorlevel 1 (
 echo Android build or verification failed. Inspect .android-tools\logs.
 pause
 exit /b 1
)
call npm run android:check-apk
if errorlevel 1 (
 echo APK source or signature verification failed.
 pause
 exit /b 1
)
echo APK: %CD%\android\app\build\outputs\apk\debug\app-debug.apk
pause
