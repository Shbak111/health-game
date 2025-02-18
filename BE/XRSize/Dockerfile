# Build stage
FROM gradle:7.6.1-jdk17 as build
WORKDIR /app

# 모든 필요한 파일 복사
COPY build.gradle settings.gradle ./
COPY gradle ./gradle
COPY gradlew ./
COPY src ./src
COPY images ./images

# images 생기는지 디버깅
RUN ls -al ./images

# 실행 권한 부여 및 캐시 초기화
RUN chmod +x ./gradlew
RUN ./gradlew clean

# 의존성 다운로드 및 빌드
RUN ./gradlew build -x test --no-daemon --refresh-dependencies --info

# Production stage
FROM openjdk:17-jdk-slim
WORKDIR /app
COPY --from=build /app/build/libs/XRSize-0.0.1-SNAPSHOT.jar app.jar
COPY --from=build /app/images /BE/XRSize/images

# JVM configuration
ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -Xms512m -Xmx2g"

# Run the application
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]

