import mediapipe as mp
import cv2
import numpy as np
import json
from datetime import datetime
import tensorflow as tf
import asyncio
import websockets
import base64

# GPU 설정
gpus = tf.config.experimental.list_physical_devices('GPU')
if gpus:
    try:
        for gpu in gpus:
            tf.config.experimental.set_memory_growth(gpu, True)
    except RuntimeError as e:
        print(f"GPU 설정 오류: {e}")

# Mediapipe 키포인트 인덱스 매핑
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

# 운동별 키포인트 및 각도 정의
EXERCISE_KEYPOINTS = {
   'BURPEE': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('elbow_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')),
           ('jump_height', ('NOSE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
       ]
   },
   'JUMP_SQUAT': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('ankle_angle', ('LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')),
           ('jump_height', ('NOSE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
       ]
   },
   'JUMPING_JACK': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('shoulder_angle', ('LEFT_ELBOW', 'LEFT_SHOULDER', 'RIGHT_SHOULDER')),
           ('hip_spread', ('LEFT_KNEE', 'LEFT_HIP', 'RIGHT_HIP')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('jump_height', ('NOSE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
       ]
   },
   'PUSH_UP': {
       'keypoints': [
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_ANKLE', 'RIGHT_ANKLE'        # 27, 28
       ],
       'angles': [
           ('elbow_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')),
           ('body_line', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')),
           ('shoulder_alignment', ('LEFT_SHOULDER', 'RIGHT_SHOULDER', 'LEFT_HIP'))
       ]
   },
   'DEADLIFT': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('back_angle', ('NOSE', 'LEFT_SHOULDER', 'LEFT_HIP'))
       ]
   },
   'KNEE_UP': {
       'keypoints': [
           'NOSE',                          # 0
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',       # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('knee_height', ('NOSE', 'LEFT_HIP', 'LEFT_KNEE')),
           ('standing_leg_angle', ('RIGHT_HIP', 'RIGHT_KNEE', 'RIGHT_ANKLE'))
       ]
   },
   'PLANK': {
       'keypoints': [
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_ANKLE', 'RIGHT_ANKLE'        # 27, 28
       ],
       'angles': [
           ('elbow_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')),
           ('body_line', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')),
           ('hip_alignment', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE'))
       ]
   },
   'SQUAT': {
       'keypoints': [
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
       ],
       'angles': [
           ('hip_angle', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')),
           ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('ankle_angle', ('LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
       ]
   },
   'LUNGE': {
       'keypoints': [
           'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
           'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX',  # 31, 32
           'LEFT_SHOULDER', 'RIGHT_SHOULDER' # 11, 12
       ],
       'angles': [
           ('front_knee_angle', ('RIGHT_HIP', 'RIGHT_KNEE', 'RIGHT_ANKLE')),
           ('back_knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('hip_angle', ('RIGHT_SHOULDER', 'RIGHT_HIP', 'RIGHT_KNEE')), 
           ('stance_width', ('LEFT_ANKLE', 'RIGHT_HIP', 'RIGHT_ANKLE')),
           ('torso_angle', ('LEFT_SHOULDER', 'RIGHT_SHOULDER', 'RIGHT_HIP'))
       ]
   },
   'MOUNTAIN_CLIMBER': {
       'keypoints': [
           'LEFT_SHOULDER', 'RIGHT_SHOULDER',  # 11, 12
           'LEFT_ELBOW', 'RIGHT_ELBOW',       # 13, 14
           'LEFT_WRIST', 'RIGHT_WRIST',       # 15, 16
           'LEFT_HIP', 'RIGHT_HIP',           # 23, 24
           'LEFT_KNEE', 'RIGHT_KNEE',         # 25, 26
           'LEFT_ANKLE', 'RIGHT_ANKLE'        # 27, 28
       ],
       'angles': [
           ('plank_line', ('LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_ANKLE')),
           ('knee_drive', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
           ('arm_angle', ('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST'))
       ]
   }
}

class ExerciseAnalyzer:
    def __init__(self):
        # Mediapipe 설정 - GPU 가속 활성화
        self.mp_pose = mp.solutions.pose
        self.pose = self.mp_pose.Pose(
            static_image_mode=False,
            model_complexity=2,
            smooth_landmarks=True,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5
        )
        
        # 템플릿 로드
        with open('exercise_templates.json', 'r') as f:
            self.templates = json.load(f)

    def calculate_angle(self, landmarks, p1_name, p2_name, p3_name):
        """세 점 사이의 각도 계산"""
        p1_idx = KEYPOINT_DICT[p1_name]
        p2_idx = KEYPOINT_DICT[p2_name]
        p3_idx = KEYPOINT_DICT[p3_name]
        
        p1 = np.array([landmarks[p1_idx].x, landmarks[p1_idx].y])
        p2 = np.array([landmarks[p2_idx].x, landmarks[p2_idx].y])
        p3 = np.array([landmarks[p3_idx].x, landmarks[p3_idx].y])
        
        radians = np.arctan2(p3[1]-p2[1], p3[0]-p2[0]) - np.arctan2(p1[1]-p2[1], p1[0]-p2[0])
        angle = np.abs(radians*180.0/np.pi)
        
        if angle > 180.0:
            angle = 360-angle
            
        return angle

    def analyze_frame(self, frame, exercise_type):
        """프레임 분석 및 정확도 계산"""
        # BGR을 RGB로 변환
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        # Mediapipe 포즈 탐지
        results = self.pose.process(rgb_frame)
        
        if not results.pose_landmarks:
            return None

        # 현재 프레임의 각도 계산
        current_angles = {}
        for angle_name, points in EXERCISE_KEYPOINTS[exercise_type]['angles']:
            angle = self.calculate_angle(
                results.pose_landmarks.landmark,
                *points
            )
            current_angles[angle_name] = angle

        # 가장 근접한 단계 찾기
        best_phase = None
        best_accuracy = 0
        phase_accuracies = {}

        for phase, phase_data in self.templates["exercises"][exercise_type]["phases"].items():
            reference_angles = phase_data["reference_angles"]
            tolerances = phase_data["tolerance"]
            
            accuracies = []
            for angle_name, target in reference_angles.items():
                if angle_name in current_angles:
                    diff = abs(current_angles[angle_name] - target)
                    tolerance = tolerances[angle_name]
                    accuracy = max(0, 100 - (diff / tolerance * 100))
                    accuracies.append(accuracy)
            
            phase_accuracy = np.mean(accuracies) if accuracies else 0
            phase_accuracies[phase] = phase_accuracy
            
            if phase_accuracy > best_accuracy:
                best_accuracy = phase_accuracy
                best_phase = phase

        # Mediapipe 탐지 결과를 이미지에 그리기
        mp_drawing = mp.solutions.drawing_utils
        annotated_frame = frame.copy()
        mp_drawing.draw_landmarks(
            annotated_frame,
            results.pose_landmarks,
            self.mp_pose.POSE_CONNECTIONS
        )

        return {
            "timestamp": datetime.now().isoformat(),
            "exercise_type": exercise_type,
            "current_phase": best_phase,
            "phase_progress": self.templates["exercises"][exercise_type]["phases"][best_phase]["progress"],
            "overall_accuracy": best_accuracy,
            "phase_accuracies": phase_accuracies,
            "current_angles": current_angles,
            "annotated_frame": base64.b64encode(cv2.imencode('.jpg', annotated_frame)[1]).decode()
        }

async def main():
    # 웹캠 설정
    cap = cv2.VideoCapture(0)
    analyzer = ExerciseAnalyzer()
    
    # WebSocket 연결 - SpringBoot 서버 주소로 변경
    async with websockets.connect('ws://[springboot-server]:8080/game/pose') as websocket:
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            # 프레임 분석
            result = analyzer.analyze_frame(frame, "BURPEE")
            
            if result:
                # 결과를 SpringBoot 서버로 전송
                await websocket.send(json.dumps({
                    'userId': 'user123',
                    'exerciseType': 'BURPEE',
                    'accuracy': result['overall_accuracy'],
                    'phase': result['current_phase'],
                    'angles': result['current_angles']
                }))
            
            # 'q' 키를 누르면 종료
            if cv2.waitKey(1) & 0xFF == ord('q'):
                break

    cap.release()
    cv2.destroyAllWindows()

if __name__ == "__main__":
    asyncio.run(main())