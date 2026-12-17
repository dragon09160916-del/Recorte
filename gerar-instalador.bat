@echo off
chcp 65001 >nul
title Recorte - gerando o instalador
cd /d "%~dp0"
echo.
echo  Gerando o instalador do Recorte...
echo  (na primeira vez ele baixa o Electron pra Windows, pode demorar uns minutos)
echo.
call npm.cmd install
if errorlevel 1 goto erro
call npm.cmd run dist
if errorlevel 1 goto erro
echo.
echo  Pronto! O instalador esta na pasta dist.
start "" "%~dp0dist"
pause
exit /b 0
:erro
echo.
echo  Deu erro. Se apareceu "symbolic link" ou "privilegio", abra este arquivo
echo  como administrador (botao direito ^> Executar como administrador) e tente de novo.
pause
exit /b 1
