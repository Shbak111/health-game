# 웹캠 통한 운동 개수 카운트 체크 할 코드
# 명령어 : cd/ml/src 후 uvicorn ref_0213_1_countRepsWithSocket:app --host 0.0.0.0 --port 8000 --reload
# 동시에 프론트 : cd fe/exercise-analysis 이동 후 npm i, npm run dev
import os
import cv2
import mediapipe as mp
import numpy as np
import json
import base64
import time
from datetime import datetime
from fastapi import FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import asyncio
import requests
import os
import base64

# ------------------------------------------------------------
# 1) MediaPipe Pose 랜드마크 키포인트 인덱스 매핑
# ------------------------------------------------------------
KEYPOINT_DICT = {
    'NOSE': 0,
    'LEFT_SHOULDER': 11, 'RIGHT_SHOULDER': 12,
    'LEFT_ELBOW': 13, 'RIGHT_ELBOW': 14,
    'LEFT_WRIST': 15, 'RIGHT_WRIST': 16,
    'LEFT_HIP': 23, 'RIGHT_HIP': 24,
    'LEFT_KNEE': 25, 'RIGHT_KNEE': 26,
    'LEFT_ANKLE': 27, 'RIGHT_ANKLE': 28,
    'LEFT_FOOT_INDEX': 31, 'RIGHT_FOOT_INDEX': 32
}

# ------------------------------------------------------------
# 2) 10가지 운동 * 5단계 별 목표각도(진리값) 정의 (예시)
#    - 실제로는 논문/자료 기반으로 수정 권장
# ------------------------------------------------------------
EXERCISE_ANGLE_REF = {
    "BURPEE": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 100, "knee_angle": 110, "ankle_angle": 90},
        3: {"hip_angle": 160, "knee_angle": 180, "ankle_angle": 90},
        4: {"hip_angle": 100, "knee_angle": 110, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    "JUMP_SQUAT": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 120, "knee_angle": 130, "ankle_angle": 90},
        3: {"hip_angle": 90,  "knee_angle": 90,  "ankle_angle": 80},
        4: {"hip_angle": 120, "knee_angle": 130, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    "JUMPING_JACK": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 170, "knee_angle": 170, "ankle_angle": 100},
        3: {"hip_angle": 160, "knee_angle": 160, "ankle_angle": 110},
        4: {"hip_angle": 170, "knee_angle": 170, "ankle_angle": 100},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    "PUSH_UP": {
        1: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 150, "knee_angle": 180, "ankle_angle": 90},
        3: {"hip_angle": 140, "knee_angle": 180, "ankle_angle": 90},
        4: {"hip_angle": 150, "knee_angle": 180, "ankle_angle": 90},
        5: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90}
    },
    "DEADLIFT": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 130, "knee_angle": 150, "ankle_angle": 90},
        3: {"hip_angle": 100, "knee_angle": 120, "ankle_angle": 90},
        4: {"hip_angle": 130, "knee_angle": 150, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    "LUNGE": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 140, "knee_angle": 140, "ankle_angle": 90},
        3: {"hip_angle": 120, "knee_angle": 90,  "ankle_angle": 80},
        4: {"hip_angle": 140, "knee_angle": 140, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    # 플랭크: 5단계를 동일하게 처리 (정확도만 송출)
    "PLANK": {
        1: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        3: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        4: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        5: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90}
    },
    "SQUAT": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 130, "knee_angle": 140, "ankle_angle": 90},
        3: {"hip_angle": 90,  "knee_angle": 90,  "ankle_angle": 80},
        4: {"hip_angle": 130, "knee_angle": 140, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    "KNEE_UP": {
        1: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 160, "knee_angle": 120, "ankle_angle": 90},
        3: {"hip_angle": 140, "knee_angle": 90,  "ankle_angle": 90},
        4: {"hip_angle": 160, "knee_angle": 120, "ankle_angle": 90},
        5: {"hip_angle": 180, "knee_angle": 180, "ankle_angle": 90}
    },
    "MOUNTAIN_CLIMBER": {
        1: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        2: {"hip_angle": 150, "knee_angle": 120, "ankle_angle": 90},
        3: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90},
        4: {"hip_angle": 150, "knee_angle": 120, "ankle_angle": 90},
        5: {"hip_angle": 170, "knee_angle": 180, "ankle_angle": 90}
    }
}

# ------------------------------------------------------------
# 3) 단계 통과 임계 정확도(%)와 제한 시간 설정 (필요 시 수정 가능)
# ------------------------------------------------------------
STAGE_PASS_THRESHOLD = 50   # 단계별 통과를 위한 최소 정확도(%)
TIME_LIMIT_SECONDS = 300     # 운동 제한 시간(초)

# ------------------------------------------------------------
# 4) 운동 분석 클래스
# ------------------------------------------------------------
class ExercisePhaseAnalyzer:
    def __init__(self, exercise_type="SQUAT"):
        self.mp_pose = mp.solutions.pose
        self.pose = self.mp_pose.Pose(
            static_image_mode=False,
            model_complexity=1,  # 정확도와 속도의 균형을 위해 1로 설정
            smooth_landmarks=True,
            min_detection_confidence=0.7,
            min_tracking_confidence=0.7
        )
        # GPU 가속 활성화 (가능한 경우)
        cv2.setUseOptimized(True)
        cv2.setNumThreads(4)
        
        self.exercise_type = exercise_type.upper()
        self.reset_counters()
        
        # 프레임 처리 최적화를 위한 캐시
        self.last_landmarks = None
        self.frame_skip_counter = 0
        self.frame_skip_threshold = 2  # 몇 프레임마다 처리할지 설정

    async def analyze_frame(self, frame):
        self.frame_skip_counter += 1
        if self.frame_skip_counter < self.frame_skip_threshold:
            # 이전 결과 재사용
            if self.last_landmarks is not None:
                return self.last_landmarks
            return None

        self.frame_skip_counter = 0

        # 프레임 크기 미리 조정
        frame = cv2.resize(frame, (640, 480))
        
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.pose.process(rgb_frame)
        
        if not results.pose_landmarks:
            return None

        # 랜드마크 계산 및 정확도 분석
        landmarks = results.pose_landmarks.landmark
        current_angles = self.calculate_angles(landmarks)
        current_stage_accuracy = self.calculate_stage_accuracy(current_angles)
        
        # 단계 진행 및 반복 횟수 업데이트
        self.update_exercise_progress(current_stage_accuracy)
        
        # 결과 이미지 생성 최적화
        annotated_frame = self.draw_landmarks(frame, results.pose_landmarks)
        image_data = self.compress_frame(annotated_frame)
        
        result = {
            "stage": self.current_stage,
            "rep_count": self.rep_count,
            "current_stage_accuracy": current_stage_accuracy,
            "overall_accuracy": self.calculate_overall_accuracy(),
            "image": image_data
        }
        
        self.last_landmarks = result
        return result

    def compress_frame(self, frame):
        """프레임 압축 최적화"""
        encode_param = [int(cv2.IMWRITE_JPEG_QUALITY), 50]
        _, buffer = cv2.imencode('.jpg', frame, encode_param)
        return base64.b64encode(buffer).decode('utf-8')

    def draw_landmarks(self, frame, landmarks):
        """랜드마크 드로잉 최적화"""
        mp_drawing = mp.solutions.drawing_utils
        annotated_frame = frame.copy()
        mp_drawing.draw_landmarks(
            annotated_frame,
            landmarks,
            self.mp_pose.POSE_CONNECTIONS,
            mp_drawing.DrawingSpec(color=(245,117,66), thickness=2, circle_radius=2),
            mp_drawing.DrawingSpec(color=(245,66,230), thickness=2, circle_radius=2)
        )
        return annotated_frame

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    print("WebSocket connection established")
    
    # 분석기 초기화 시 기본 운동 타입 설정
    analyzer = ExercisePhaseAnalyzer(exercise_type="SQUAT")
    frame_queue = asyncio.Queue(maxsize=2)  # 최대 2개의 프레임만 큐에 저장
    
    async def process_frames():
        while True:
            try:
                frame = await frame_queue.get()
                if frame is None:  # 종료 신호
                    break
                    
                result = await analyzer.analyze_frame(frame)
                if result and websocket.client_state == WebSocketState.CONNECTED:
                    await websocket.send_json(result)
                
            except Exception as e:
                print(f"Frame processing error: {str(e)}")
            finally:
                frame_queue.task_done()
    
    # 프레임 처리 태스크 시작
    process_task = asyncio.create_task(process_frames())
    
    try:
        while True:
            data = await websocket.receive_json()
            
            # 운동 타입 변경 처리
            if 'exerciseType' in data:
                new_type = data['exerciseType']
                analyzer.exercise_type = new_type.upper()
                analyzer.reset_counters()
                print(f"Exercise type changed to: {analyzer.exercise_type}")
                continue

            # 프레임 처리(최적화 버전)
            if 'frame' in data:
                try:
                    # 이전 프레임이 아직 처리 중이면 스킵
                    if frame_queue.full():
                        continue
                        
                    # 프레임 디코딩
                    frame_data = base64.b64decode(data['frame'])
                    np_arr = np.frombuffer(frame_data, np.uint8)
                    frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
                    
                    if frame is not None:
                        await frame_queue.put(frame)
                    
                except Exception as e:
                    print(f"Frame decoding error: {str(e)}")
                    continue
                
            # 프레임 처리 간격 조절 (CPU 부하 감소)
            await asyncio.sleep(0.01)
                    
    except WebSocketDisconnect:
        print("WebSocket disconnected")
    except Exception as e:
        print(f"WebSocket error: {str(e)}")
    finally:
        # 정리 작업
        await frame_queue.put(None)  # 프레임 처리 루프 종료 신호
        await process_task  # 프레임 처리 태스크 완료 대기
        await websocket.close()
        print("WebSocket connection closed")

if __name__ == "__main__":
    uvicorn.run(
        app, 
        host="0.0.0.0", 
        port=8000,
        workers=1  # WebSocket 연결의 안정성을 위해 단일 워커 사용
    )