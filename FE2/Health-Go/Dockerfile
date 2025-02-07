# 기본 Node.js 이미지를 사용
FROM node:18

# 작업 디렉토리 설정
WORKDIR /app

# 종속성 설치
COPY package.json ./
COPY package-lock.json ./
RUN npm install

# 앱 소스 복사
COPY . .

# Vite 개발 서버 실행 명령어
CMD ["vite", "preview", "--port", "3000", "--host", "0.0.0.0"]
