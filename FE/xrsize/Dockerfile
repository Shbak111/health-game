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

# React 앱 빌드
RUN npm run build

# 2. 프로덕션 단계
FROM nginx:alpine

# 빌드된 파일을 Nginx 서버의 기본 디렉토리로 복사
COPY --from=build /app/build /usr/share/nginx/html

# 80 포트 열기
EXPOSE 80

# Nginx 서버 실행
CMD ["nginx", "-g", "daemon off;"]
