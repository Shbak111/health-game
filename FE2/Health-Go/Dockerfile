# 1. 빌드 단계
FROM node:18 AS build

# 작업 디렉토리 설정
WORKDIR /app

# package.json 및 package-lock.json 파일 복사
COPY package.json package-lock.json ./

# 의존성 설치
RUN npm install

# 소스 코드 복사
COPY . ./

# Vite 앱 빌드
RUN npm run build

# 2. 프로덕션 단계
FROM node:18-slim

# 작업 디렉토리 설정
WORKDIR /app

# 빌드된 파일을 복사
COPY --from=build /app/dist /app/dist

# 3000 포트 열기
EXPOSE 3000

# Vite 서버 실행
CMD ["npm", "run", "preview", "--host", "0.0.0.0", "--port", "3000"]