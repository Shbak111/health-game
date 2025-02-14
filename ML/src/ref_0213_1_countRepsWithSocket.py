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
import requests  # <-- OpenVidu 토큰 발급을 위해 requests 추가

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
            model_complexity=0,  # 모델 복잡도 0 (수정됨)
            smooth_landmarks=True,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5
        )
        cv2.setNumThreads(4)

        # 현재 운동 종류 (대문자로 통일)
        self.exercise_type = exercise_type.upper()
        self.current_stage = 1
        self.rep_count = 0
        self.global_accuracy_sum = 0.0
        self.global_accuracy_count = 0
        self.current_rep_stage_accuracies = []
        self.start_time = None

    def start_timer(self):
        self.start_time = time.time()  # 타이머 시작

    def is_time_over(self):
        if self.start_time is None:
            return False
        return (time.time() - self.start_time) >= TIME_LIMIT_SECONDS  # 제한 시간 초과 여부

    def calculate_angle(self, landmarks, p1_name, p2_name, p3_name):
        p1_idx = KEYPOINT_DICT[p1_name]
        p2_idx = KEYPOINT_DICT[p2_name]
        p3_idx = KEYPOINT_DICT[p3_name]

        p1 = np.array([landmarks[p1_idx].x, landmarks[p1_idx].y])
        p2 = np.array([landmarks[p2_idx].x, landmarks[p2_idx].y])
        p3 = np.array([landmarks[p3_idx].x, landmarks[p3_idx].y])
        
        v1 = p1 - p2
        v2 = p3 - p2
        dot = np.dot(v1, v2)
        norm = (np.linalg.norm(v1) * np.linalg.norm(v2)) + 1e-7
        cosine_angle = dot / norm
        angle = np.arccos(np.clip(cosine_angle, -1.0, 1.0))
        return np.degrees(angle)
    
    def analyze_frame(self, frame):
        if self.start_time is None:
            self.start_timer()  # 첫 프레임 도착 시 타이머 시작

        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.pose.process(rgb_frame)
        if not results.pose_landmarks:
            return None

        landmarks = results.pose_landmarks.landmark
        # 왼쪽 기준 각도 계산
        hip_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')
        knee_angle = self.calculate_angle(landmarks, 'LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')
        ankle_angle = self.calculate_angle(landmarks, 'LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')
        current_angles = {
            "hip_angle": hip_angle,
            "knee_angle": knee_angle,
            "ankle_angle": ankle_angle
        }

        current_stage_accuracy = self.calculate_stage_accuracy(current_angles)
        if current_stage_accuracy >= STAGE_PASS_THRESHOLD:
            self.current_rep_stage_accuracies.append(current_stage_accuracy)
            self.current_stage += 1

            if self.current_stage > 5:
                self.rep_count += 1
                rep_accuracy = sum(self.current_rep_stage_accuracies) / len(self.current_rep_stage_accuracies)
                self.global_accuracy_sum += rep_accuracy
                self.global_accuracy_count += 1
                self.current_stage = 1
                self.current_rep_stage_accuracies = []

        mp_drawing = mp.solutions.drawing_utils
        annotated_frame = frame.copy()
        mp_drawing.draw_landmarks(
            annotated_frame,
            results.pose_landmarks,
            mp.solutions.pose.POSE_CONNECTIONS
        )
        # 해상도 축소 및 JPEG 압축 (압축률 50%)
        resized_frame = cv2.resize(annotated_frame, (640, 480))
        _, buffer = cv2.imencode('.jpg', resized_frame, [cv2.IMWRITE_JPEG_QUALITY, 50])
        base64_image = base64.b64encode(buffer).decode('utf-8')

        overall_accuracy = None
        if self.global_accuracy_count > 0:
            overall_accuracy = self.global_accuracy_sum / self.global_accuracy_count
            overall_accuracy = int(overall_accuracy)

        return {
            "timestamp": datetime.now().isoformat(),
            "stage": self.current_stage,
            "rep_count": self.rep_count,
            "current_stage_accuracy": current_stage_accuracy,
            "overall_accuracy": overall_accuracy,
            "image": base64_image
        }

    def calculate_stage_accuracy(self, current_angles):
        if self.exercise_type not in EXERCISE_ANGLE_REF:
            return 0
        if self.current_stage not in EXERCISE_ANGLE_REF[self.exercise_type]:
            return 0

        target_angles = EXERCISE_ANGLE_REF[self.exercise_type][self.current_stage]
        diff_hip = abs(current_angles["hip_angle"] - target_angles["hip_angle"])
        diff_knee = abs(current_angles["knee_angle"] - target_angles["knee_angle"])
        diff_ankle = abs(current_angles["ankle_angle"] - target_angles["ankle_angle"])
        mean_diff = (diff_hip + diff_knee + diff_ankle) / 3.0
        accuracy = int(max(0, 100 - (mean_diff * 2)))
        return accuracy

# ------------------------------------------------------------
# 5) FastAPI & WebSocket 서버 (OpenVidu 클라이언트에서 프레임 수신)
# ------------------------------------------------------------
app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/health")
def health_check():
    return {"status": "OK"}

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    print("WebSocket connection established")
    
    # 초기 운동 종류: "SQUAT" (프론트엔드에서 변경 가능)
    analyzer = ExercisePhaseAnalyzer(exercise_type="SQUAT")
    
    try:
        while True:
            data = await websocket.receive_json()  # 클라이언트 메시지 수신
            # 운동 종류 변경 처리
            if 'exerciseType' in data:
                new_type = data['exerciseType']
                analyzer.exercise_type = new_type.upper()
                print(f"Exercise type changed to: {analyzer.exercise_type}")
                continue

            # 클라이언트에서 전송된 영상 프레임 처리
            if 'frame' in data:
                b64_frame = data['frame']
                frame_data = base64.b64decode(b64_frame)
                if not frame_data:
                    continue
                np_arr = np.frombuffer(frame_data, np.uint8)
                frame = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
                if frame is None:
                    continue

                result = analyzer.analyze_frame(frame)
                if result is not None:
                    await websocket.send_json(result)

                # 시간 제한 체크 후 종료
                if analyzer.is_time_over():
                    final_result = {
                        "final_message": "Time is up!",
                        "rep_count": analyzer.rep_count
                    }
                    if analyzer.global_accuracy_count > 0:
                        final_result["overall_accuracy"] = (
                            analyzer.global_accuracy_sum / analyzer.global_accuracy_count
                        )
                    await websocket.send_json(final_result)
                    break

            await asyncio.sleep(0.01)  # 짧은 딜레이
    except Exception as e:
        print(f"WebSocket error: {str(e)}")
    finally:
        await websocket.close()
        print("WebSocket connection closed")

#############################
# 여기서부터 OpenVidu 토큰 발급 API 추가
#############################
OPENVIDU_URL = os.getenv("OPENVIDU_URL", "https://YOUR-OPENVIDU-SERVER:4443")
OPENVIDU_SECRET = os.getenv("OPENVIDU_SECRET", "MY_SECRET")

def _openvidu_headers():
    """
    OpenVidu 서버와 통신하기 위한 기본 헤더 생성.
    Basic Auth = base64("OPENVIDU:SECRET")
    """
    auth_str = "OPENVIDU:" + OPENVIDU_SECRET
    auth_bytes = auth_str.encode("utf-8")
    base64_auth = base64.b64encode(auth_bytes).decode("utf-8")
    return {
        "Authorization": f"Basic {base64_auth}",
        "Content-Type": "application/json",
    }

@app.post("/openvidu/token")
def create_openvidu_token():
    """
    1) 세션 생성
    2) 발급된 세션 ID를 이용해 토큰 생성
    3) 토큰 반환
    """
    try:
        # 1) 세션 생성
        session_res = requests.post(
            f"{OPENVIDU_URL}/api/sessions",
            headers=_openvidu_headers(),
            json={}  # 필요한 경우 { "customSessionId": "내_세션_ID" } 등
        )
        if session_res.status_code not in [200, 201]:
            return {"error": f"세션 생성 실패 (status={session_res.status_code})"}

        session_id = session_res.json().get("id")
        if not session_id:
            return {"error": "세션 ID를 가져오지 못했습니다."}

        # 2) 토큰 생성
        token_res = requests.post(
            f"{OPENVIDU_URL}/api/tokens",
            headers=_openvidu_headers(),
            json={"session": session_id}
        )
        if token_res.status_code not in [200, 201]:
            return {"error": f"토큰 생성 실패 (status={token_res.status_code})"}

        token = token_res.json().get("token")
        if not token:
            return {"error": "토큰 값을 가져오지 못했습니다."}

        # 3) 토큰 반환
        return {"token": token}

    except Exception as e:
        return {"error": f"OpenVidu 토큰 발급 중 예외 발생: {str(e)}"}


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
