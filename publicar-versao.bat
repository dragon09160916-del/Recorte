@echo off
chcp 65001 >nul
title Recorte - publicar versao nova
cd /d "%~dp0"
for /f "delims=" %%v in ('node -p "require('./package.json').version"') do set ATUAL=%%v
echo.
echo  Versao atual do Recorte: %ATUAL%
echo  ANTES: faca Commit + Push no GitHub Desktop, pra release sair com o codigo certo.
echo.
set /p NOVA= Numero da versao nova (ex: 0.3.0, sem o "v"): 
if "%NOVA%"=="" goto fim
call npm.cmd version %NOVA% --no-git-tag-version --allow-same-version
if errorlevel 1 goto erro
if exist dist rmdir /s /q dist
call npm.cmd install
if errorlevel 1 goto erro
call npm.cmd run dist
if errorlevel 1 goto erro
start "" "%~dp0dist"
start "" "https://github.com/dragon09160916-del/recorde/releases/new?tag=v%NOVA%&title=Recorte%%20%NOVA%"
echo.
echo  Pronto! Abri a pasta dist e a pagina de release do GitHub.
echo  Na pagina do GitHub:
echo    1. Arraste estes 3 arquivos da pasta dist:
echo         Recorte-Instalador-%NOVA%.exe
echo         Recorte-Instalador-%NOVA%.exe.blockmap
echo         latest.yml
echo    2. Escreva o que mudou (aparece no botao "O que mudou?" do Recorte)
echo    3. Clique em "Publish release"
echo  Depois disso, quem tem o Recorte instalado recebe o aviso de versao nova.
echo  Lembre de fazer Commit + Push do package.json com a versao nova.
echo.
pause
exit /b 0
:erro
echo.
echo  Deu erro. Se apareceu "symbolic link" ou "privilegio", abra este arquivo
echo  como administrador (botao direito ^> Executar como administrador).
pause
exit /b 1
:fim
exit /b 0
