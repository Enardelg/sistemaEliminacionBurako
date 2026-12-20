# Actualización local a v0.6.3
1. Guardá una copia de seguridad de tu repositorio actual y verificá que estés en la rama main.
2. Copiá el contenido de este ZIP en la raíz de tu repositorio (incluidas las carpetas src, tests y .github), reemplazando archivos existentes. No borres la carpeta .git.
3. En Git Bash, desde la raíz del repositorio, ejecutá:
   npm ci
   npm test
   npm run build
   git status
4. Si todo funciona y la rama está al día, ejecutá:
   git add .
   git commit -m "v0.6.3: final de zona por resultado del cuarto partido"
   git push origin main
5. GitHub Actions compila y publica la web automáticamente si Pages está configurado.
No se incluye node_modules ni dist porque se generan mediante los comandos anteriores.
