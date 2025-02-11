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

# 빌드 추가
RUN npm run build

CMD ["npm", "run", "start"]