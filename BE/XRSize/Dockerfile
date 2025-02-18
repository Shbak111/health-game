# 싱글 스테이지 Dockerfile
FROM gradle:7.6.1-jdk17

WORKDIR /app

# 필요한 파일 모두 복사
COPY build.gradle settings.gradle ./
COPY gradle ./gradle
COPY gradlew ./
COPY src ./src
COPY images ./images

# 디버그: 이미지 폴더 내용 확인
RUN ls -al ./images

# Gradle 실행 권한 부여 & 정리
RUN chmod +x ./gradlew
RUN ./gradlew clean

# 빌드 (테스트 제외, 캐시 갱신 등)
RUN ./gradlew build -x test --no-daemon --refresh-dependencies --info

# JVM 설정
ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -Xms512m -Xmx2g"

# 어플리케이션 실행 포트 (옵션)
EXPOSE 8080

# JAR 실행 (빌드 결과물이 build/libs 폴더에 있다고 가정)
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar build/libs/XRSize-0.0.1-SNAPSHOT.jar"]