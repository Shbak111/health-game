FROM python:3.10-slim

# 작업 디렉토리 설정
WORKDIR /app

# 시스템 의존성 설치 및 정리
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1-mesa-glx \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender-dev \
    libx11-6 \
    ffmpeg \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && apt-get clean

# requirements.txt 먼저 복사하여 캐시 활용
COPY requirements.txt /app/
RUN pip install --no-cache-dir -r requirements.txt

# 소스 코드와 데이터 파일 복사
COPY src/ /app/src/
COPY ./data/truth_values/ /app/data/truth_values/


# Healthcheck 추가
HEALTHCHECK --interval=30s --timeout=3s \
  CMD curl --fail http://localhost:8000/health || exit 1

# 8000 포트 열기
EXPOSE 8000

# FastAPI 애플리케이션 실행
CMD ["uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8000"]
