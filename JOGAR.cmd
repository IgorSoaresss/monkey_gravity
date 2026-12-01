@echo off
setlocal
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 22.12 ou superior nao foi encontrado. Instale o Node.js e tente novamente.
  pause
  exit /b 1
)
where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo npm nao foi encontrado. Reinstale o Node.js com npm incluido.
  pause
  exit /b 1
)
where java >nul 2>nul
if errorlevel 1 (
  echo Java 21 nao foi encontrado. Instale o Java 21 e tente novamente.
  pause
  exit /b 1
)

node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit((a===20&&b>=19)||(a>=22&&(a>22||b>=12))?0:1)"
if errorlevel 1 (
  echo Este projeto precisa do Node.js 22.12 ou superior (ou Node 20.19+).
  pause
  exit /b 1
)

if not exist "node_modules\vite\bin\vite.js" (
  echo Instalando dependencias. E necessaria conexao com a internet...
  call npm.cmd ci
  if errorlevel 1 goto install_error
)

echo Compilando o frontend...
call npm.cmd run build
if errorlevel 1 (
  echo A compilacao do frontend falhou.
  pause
  exit /b 1
)

echo Iniciando o backend Spring Boot...
start "Monkey Gravity AV2 - Spring Boot" /D "%~dp0backend-java" cmd /k "mvnw.cmd spring-boot:run"

node -e "const http=require('node:http');const deadline=Date.now()+60000;function check(){const r=http.get('http://127.0.0.1:8091',res=>{res.resume();if(res.statusCode<500)process.exit(0);setTimeout(check,500)});r.on('error',()=>Date.now()>deadline?process.exit(1):setTimeout(check,500));r.setTimeout(2000,()=>r.destroy())}check()"
if errorlevel 1 (
  echo O jogo nao respondeu. Confira os erros na janela Monkey Gravity AV2 - Spring Boot.
  pause
  exit /b 1
)

start "" "http://localhost:8091"
echo O jogo abriu no navegador. Mantenha a janela do Spring Boot aberta durante a partida.
exit /b 0

:install_error
echo A instalacao falhou. Verifique sua conexao e tente novamente.
pause
exit /b 1


