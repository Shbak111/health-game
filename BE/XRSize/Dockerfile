# Backend Dockerfile
# Path: backend/xrsize/Dockerfile

FROM gradle:7.6.1-jdk17 as build
WORKDIR /app

# Copy only dependency-related files first
COPY build.gradle settings.gradle ./
COPY gradle ./gradle
COPY gradlew ./
# Cache dependencies
RUN gradle dependencies --no-daemon

# Copy source code and build
COPY src ./src
RUN gradle build -x test --no-daemon

# Production stage
FROM openjdk:17-jdk-slim
WORKDIR /app
COPY --from=build /app/build/libs/*.jar app.jar

# JVM configuration
ENV JAVA_OPTS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0"
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]