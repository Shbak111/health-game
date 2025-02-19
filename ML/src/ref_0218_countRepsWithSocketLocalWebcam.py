import cv2
import mediapipe as mp
import numpy as np
import asyncio
import websockets
import json
import base64
import time
from datetime import datetime

# -----------------------------------------
# 1) 전역 상수 설정
# -----------------------------------------
TARGET_WIDTH = 320       # 전송할 이미지 너비
TARGET_HEIGHT = 240      # 전송할 이미지 높이
JPEG_QUALITY = 25        # JPEG 압축 품질 (낮을수록 파일 크기 작음)

# -----------------------------------------
# 2) MediaPipe Pose 랜드마크 인덱스 매핑
# -----------------------------------------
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

# -----------------------------------------
# 3) 10가지 운동 * 5단계 별 목표각도 정의
# -----------------------------------------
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

# -----------------------------------------
# 4) 단계 통과 임계 정확도(%) 및 제한 시간 설정
# -----------------------------------------
STAGE_PASS_THRESHOLD = 50    # 단계별 통과 최소 정확도(%)
TIME_LIMIT_SECONDS = 300     # 운동 제한 시간(초)

# -----------------------------------------
# 5) 운동 분석 클래스
# -----------------------------------------
class ExercisePhaseAnalyzer:
    def __init__(self, exercise_type="SQUAT"):
        self.mp_pose = mp.solutions.pose
        self.pose = self.mp_pose.Pose(
            static_image_mode=False,
            model_complexity=0,
            smooth_landmarks=True,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5
        )
        cv2.setNumThreads(4)
        self.exercise_type = exercise_type.upper()
        self.reset_counters()

    def reset_counters(self):
        """모든 카운터와 정확도 관련 변수를 초기화"""
        self.current_stage = 1
        self.rep_count = 0
        self.global_accuracy_sum = 0.0
        self.global_accuracy_count = 0
        self.current_rep_stage_accuracies = []
        self.start_time = None

    def start_timer(self):
        self.start_time = time.time()

    def is_time_over(self):
        """운동 제한 시간을 초과했는지 확인"""
        if self.start_time is None:
            return False
        return (time.time() - self.start_time) >= TIME_LIMIT_SECONDS

    def calculate_angle(self, landmarks, p1_name, p2_name, p3_name):
        """p1-p2-p3 세 점을 이은 각도 계산"""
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
        """단일 프레임을 분석해 현재 단계 정확도 및 누적 정보를 업데이트"""
        if self.start_time is None:
            self.start_timer()

        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.pose.process(rgb_frame)
        if not results.pose_landmarks:
            return None

        landmarks = results.pose_landmarks.landmark
        hip_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')
        knee_angle = self.calculate_angle(landmarks, 'LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')
        ankle_angle = self.calculate_angle(landmarks, 'LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')
        
        current_angles = {
            "hip_angle": hip_angle,
            "knee_angle": knee_angle,
            "ankle_angle": ankle_angle
        }

        current_stage_accuracy = self.calculate_stage_accuracy(current_angles)

        # 조건 충족 시 다음 스테이지로 이동
        if current_stage_accuracy >= STAGE_PASS_THRESHOLD:
            self.current_rep_stage_accuracies.append(current_stage_accuracy)
            self.current_stage += 1

            # 5단계를 모두 마치면 1회 반복(rep) 완료
            if self.current_stage > 5:
                self.rep_count += 1
                rep_accuracy = sum(self.current_rep_stage_accuracies) / len(self.current_rep_stage_accuracies)
                self.global_accuracy_sum += rep_accuracy
                self.global_accuracy_count += 1

                self.current_stage = 1
                self.current_rep_stage_accuracies = []

        # 전송을 위해 이미지도 base64로 인코딩
        resized_frame = cv2.resize(frame, (TARGET_WIDTH, TARGET_HEIGHT))
        _, buffer = cv2.imencode('.jpg', resized_frame, [cv2.IMWRITE_JPEG_QUALITY, JPEG_QUALITY])
        base64_image = base64.b64encode(buffer).decode('utf-8')

        # 전체 정확도 계산
        overall_accuracy = None
        if self.global_accuracy_count > 0:
            overall_accuracy = int(self.global_accuracy_sum / self.global_accuracy_count)

        return {
            "timestamp": datetime.now().isoformat(),
            "stage": self.current_stage,
            "rep_count": self.rep_count,
            "current_stage_accuracy": int(current_stage_accuracy),
            "overall_accuracy": overall_accuracy,
            "image": base64_image  # 서버 쪽에서 필요하다면 사용
        }

    def calculate_stage_accuracy(self, current_angles):
        """현재 스테이지의 목표 각도와 실제 각도의 차이로 정확도 계산"""
        if self.exercise_type not in EXERCISE_ANGLE_REF:
            return 0
        if self.current_stage not in EXERCISE_ANGLE_REF[self.exercise_type]:
            return 0

        target_angles = EXERCISE_ANGLE_REF[self.exercise_type][self.current_stage]
        diff_hip = abs(current_angles["hip_angle"] - target_angles["hip_angle"])
        diff_knee = abs(current_angles["knee_angle"] - target_angles["knee_angle"])
        diff_ankle = abs(current_angles["ankle_angle"] - target_angles["ankle_angle"])
        
        mean_diff = (diff_hip + diff_knee + diff_ankle) / 3.0
        # 예: mean_diff * 2 값을 100에서 빼서 정확도 환산
        accuracy = int(max(0, 100 - (mean_diff * 2)))
        return accuracy

# -----------------------------------------
# 6) WebSocket을 통해 로컬 웹캠 프레임 + 분석 결과 전송
# -----------------------------------------
async def send_webcam_frames(exercise_type="SQUAT", server_url="ws://localhost:3000/ws"):
    """로컬 웹캠에서 프레임을 읽어 MediaPipe로 분석 후, WS로 전송"""
    analyzer = ExercisePhaseAnalyzer(exercise_type=exercise_type)
    cap = cv2.VideoCapture(0)

    # 필요 시 해상도 설정 (카메라가 지원한다면)
    # cap.set(cv2.CAP_PROP_FRAME_WIDTH, 1280)
    # cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 720)

    frame_skip_counter = 0
    FRAME_SKIP_RATE = 3  # 3프레임 중 1프레임만 전송

    try:
        async with websockets.connect(server_url) as websocket:
            print(f"WebSocket 서버 연결 성공: {server_url}")
            
            # 필요하면 서버에 운동 타입 정보 먼저 전송
            # await websocket.send(json.dumps({"exerciseType": exercise_type}))

            while True:
                ret, frame = cap.read()
                if not ret:
                    print("카메라에서 프레임을 읽을 수 없습니다.")
                    break
                
                # 프레임 스킵 (과부하 방지)
                frame_skip_counter += 1
                if frame_skip_counter % FRAME_SKIP_RATE != 0:
                    continue

                # MediaPipe 분석
                result = analyzer.analyze_frame(frame)
                if result is None:
                    continue  # 사람 인식 실패 시 skip

                # 분석 결과를 서버로 전송
                await websocket.send(json.dumps(result))

                # 필요하면 서버 응답 수신
                try:
                    response = await asyncio.wait_for(websocket.recv(), timeout=0.01)
                    # 이 예시에서는 수신된 응답을 단순히 출력
                    print("서버 응답:", response)
                except asyncio.TimeoutError:
                    pass

                # 제한 시간 초과 체크
                if analyzer.is_time_over():
                    final_result = {
                        "final_message": "Time is up!",
                        "rep_count": analyzer.rep_count,
                        "overall_accuracy": int(analyzer.global_accuracy_sum / analyzer.global_accuracy_count)
                        if analyzer.global_accuracy_count > 0 else 0
                    }
                    await websocket.send(json.dumps(final_result))
                    analyzer.reset_counters()
                    break

                # 화면에도 보여주고 싶다면 주석 해제
                # cv2.imshow("Local Webcam", frame)
                # if cv2.waitKey(1) & 0xFF == ord('q'):
                #     break

    except Exception as e:
        print(f"WebSocket 연결 에러: {str(e)}")
    finally:
        cap.release()
        cv2.destroyAllWindows()

# -----------------------------------------
# 7) 메인 함수
# -----------------------------------------
def main():
    # asyncio.run()을 통해 비동기 함수 실행
    # 필요에 따라 exercise_type과 server_url을 바꿀 수 있음
    asyncio.run(send_webcam_frames(exercise_type="SQUAT", server_url="ws://localhost:3000/ws"))

if __name__ == "__main__":
    main()
