import asyncio
import os
import base64
from aiohttp import web
import socketio
import cv2
import mediapipe as mp
import numpy as np
import json
from datetime import datetime

# Socket.IO 서버 생성
sio = socketio.AsyncServer(cors_allowed_origins='*', async_mode='aiohttp')
app = web.Application()
sio.attach(app)

# 키포인트 정의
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
       # Mediapipe 설정
       self.mp_pose = mp.solutions.pose
       self.pose = self.mp_pose.Pose(
           static_image_mode=False,
           model_complexity=2,
           smooth_landmarks=True,
           min_detection_confidence=0.5,
           min_tracking_confidence=0.5
       )
       
       # 템플릿 파일 로드
       current_dir = os.path.dirname(os.path.abspath(__file__))
       template_path = os.path.join(current_dir, '..', 'data', 'truth_values', 'exercise_templates.json')
       
       with open(template_path, 'r') as f:
           self.templates = json.load(f)
       
       # 초기화 및 추적 변수
       self.initialization_frames = 10
       self.frame_count = 0
       self.current_phase = "1"
       self.phase_history = []
       self.angle_buffer = []
       self.buffer_size = 3  # 버퍼 크기 축소
       self.last_phase_change = datetime.now()
       self.min_phase_duration = 0.3  # 최소 단계 지속 시간
       self.phase_confidence = {}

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

    def smooth_angles(self, current_angles):
        """각도값 스무딩 처리"""
        if not self.angle_buffer:
            return current_angles
            
        smoothed_angles = {}
        for angle_name in current_angles.keys():
            angle_history = [frame.get(angle_name, current_angles[angle_name]) 
                            for frame in self.angle_buffer[-3:]]  # 최근 3프레임만 사용
            angle_history.append(current_angles[angle_name])
            
            # 이상치 제거 임계값 조정
            median = np.median([frame.get(angle_name, current_angles[angle_name]) 
                                for frame in self.angle_buffer[-3:]])
            
            if abs(current_angles[angle_name] - median) > 30:  # 이상치 판별
                current_angles[angle_name] = median  # 이상치를 중앙값으로 대체
                
            # 중앙값에서 크게 벗어나지 않는 값들만 선택
            valid_angles = [a for a in angle_history if abs(a - median) <= 30]
                
            if valid_angles:
                weights = np.exp(np.linspace(0, 1, len(valid_angles)))
                smoothed_angles[angle_name] = np.average(valid_angles, weights=weights)
            else:
                smoothed_angles[angle_name] = current_angles[angle_name]
                    
        return smoothed_angles

    def try_phase_transition(self, next_phase):
       """단계 전환 시도"""
       if (datetime.now() - self.last_phase_change).total_seconds() >= self.min_phase_duration:
           self.current_phase = next_phase
           self.last_phase_change = datetime.now()
           return True
       return False
    def get_phase_confidence(self, phase_accuracies):
        """각 단계별 신뢰도 업데이트"""
        for phase, accuracy in phase_accuracies.items():
            if phase not in self.phase_confidence:
                self.phase_confidence[phase] = []
            
            self.phase_confidence[phase].append(accuracy)
            if len(self.phase_confidence[phase]) > 5:  # 최근 5개 프레임만 유지
                self.phase_confidence[phase].pop(0)
                
        return {phase: np.mean(scores) for phase, scores in self.phase_confidence.items()}

    def is_valid_transition(self, current_phase, next_phase, confidence_scores):
        # 최소 지속 시간 체크
        if (datetime.now() - self.last_phase_change).total_seconds() < self.min_phase_duration:
            return False
            
        current_confidence = confidence_scores.get(current_phase, 0)
        next_confidence = confidence_scores.get(next_phase, 0)
        
        # 임계값 하향 조정
        if next_confidence - current_confidence < 10:  # 15%에서 10%로 낮춤
            return False
            
        current_num = int(current_phase)
        next_num = int(next_phase)
        
        # 순환 로직 추가
        if current_num == 8 and next_num == 1:  # 마지막 단계에서 처음으로
            return True
        elif abs(next_num - current_num) > 1:  # 그 외에는 한 단계씩만
            return False
            
        return True

    def analyze_frame(self, frame, exercise_type):
        """프레임 분석 및 정확도 계산"""
        self.frame_count += 1
        
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.pose.process(rgb_frame)
        
        if not results.pose_landmarks:
            return None

        # 초기화 프레임 동안은 기본값 반환
        if self.frame_count < self.initialization_frames:
            return {
                "timestamp": datetime.now().isoformat(),
                "exercise_type": exercise_type,
                "current_phase": "1",
                "phase_progress": 0,
                "overall_accuracy": 0,
                "phase_accuracies": {},
                "current_angles": {},
                "message": "Initializing pose detection...",
                "annotated_frame": base64.b64encode(frame).decode()
            }

        # 현재 각도 계산
        current_angles = {}
        for angle_name, points in EXERCISE_KEYPOINTS[exercise_type]['angles']:
            angle = self.calculate_angle(
                results.pose_landmarks.landmark,
                *points
            )
            current_angles[angle_name] = angle

        # 각도 버퍼 업데이트 및 스무딩
        self.angle_buffer.append(current_angles)
        if len(self.angle_buffer) > self.buffer_size:
            self.angle_buffer.pop(0)
            
        smoothed_angles = self.smooth_angles(current_angles)

        # 각 단계별 정확도 계산
        phase_accuracies = {}
        for phase, phase_data in self.templates["exercises"][exercise_type]["phases"].items():
            reference_angles = phase_data["reference_angles"]
            tolerances = phase_data["tolerance"]
            
            accuracies = []
            for angle_name, target in reference_angles.items():
                if angle_name in smoothed_angles:
                    diff = abs(smoothed_angles[angle_name] - target)
                    max_tolerance = tolerances[angle_name] * 1.5  # 허용 오차 범위 50% 증가
                    
                    # 각도별 가중치 설정
                    weight = 1.0
                    if angle_name in ['knee_angle', 'hip_angle']:
                        weight = 1.2
                    elif angle_name in ['ankle_angle']:
                        weight = 0.8
                        
                    accuracy = max(0, 100 - (diff / max_tolerance * 100))
                    accuracies.append(min(100, accuracy * weight))
            
            phase_accuracy = np.mean(accuracies) if accuracies else 0
            if phase_accuracy < 5:  # 매우 낮은 정확도는 0으로 처리
                phase_accuracy = 0
            phase_accuracies[phase] = phase_accuracy

        # 단계별 신뢰도 업데이트
        confidence_scores = self.get_phase_confidence(phase_accuracies)
        
        # 현재 단계의 정확도 계산 및 스무딩
        current_accuracy = phase_accuracies.get(self.current_phase, 0)
        if current_accuracy > 0:
            if not hasattr(self, 'accuracy_buffer'):
                self.accuracy_buffer = []
            self.accuracy_buffer.append(current_accuracy)
            if len(self.accuracy_buffer) > 5:
                self.accuracy_buffer.pop(0)
            current_accuracy = np.mean(self.accuracy_buffer)

        # 스쿼트 특화 로직 개선
        if exercise_type == "SQUAT":
            current_phase_num = int(self.current_phase)
            if current_phase_num == 1:
                # 더 민감한 전환 조건
                if (smoothed_angles['knee_angle'] < 170 and 
                    smoothed_angles['hip_angle'] < 170):
                    self.try_phase_transition("2")
            
            # 각 단계별 전환 조건 세분화
            if current_phase_num == 1:  # 시작 자세
                if (smoothed_angles['knee_angle'] < 160 and 
                    smoothed_angles['hip_angle'] < 160 and 
                    confidence_scores.get("2", 0) > 60):
                    self.try_phase_transition("2")
                    
            elif current_phase_num == 2:  # 하강 단계
                if (smoothed_angles['knee_angle'] < 100 and 
                    smoothed_angles['hip_angle'] < 100 and 
                    confidence_scores.get("3", 0) > 60):
                    self.try_phase_transition("3")
                    
            elif current_phase_num == 3:  # 최저점
                if (smoothed_angles['knee_angle'] > 130 and 
                    smoothed_angles['hip_angle'] > 130 and 
                    confidence_scores.get("4", 0) > 60):
                    self.try_phase_transition("4")
                    
            elif current_phase_num == 4:  # 상승 단계
                if (smoothed_angles['knee_angle'] > 170 and 
                    smoothed_angles['hip_angle'] > 170 and 
                    confidence_scores.get("1", 0) > 60):
                    self.try_phase_transition("1")

        # 포즈 시각화
        mp_drawing = mp.solutions.drawing_utils
        annotated_frame = frame.copy()
        mp_drawing.draw_landmarks(
            annotated_frame,
            results.pose_landmarks,
            self.mp_pose.POSE_CONNECTIONS
        )

        # 피드백 메시지 생성
        feedback = self.generate_feedback(
            exercise_type, 
            smoothed_angles,
            self.templates["exercises"][exercise_type]["phases"][self.current_phase]["reference_angles"]
        )

        return {
            "timestamp": datetime.now().isoformat(),
            "exercise_type": exercise_type,
            "current_phase": self.current_phase,
            "phase_progress": self.templates["exercises"][exercise_type]["phases"][self.current_phase]["progress"],
            "overall_accuracy": current_accuracy,
            "phase_accuracies": phase_accuracies,
            "current_angles": smoothed_angles,
            "feedback": feedback,
            "confidence_scores": confidence_scores,
            "phase_history": self.phase_history[-5:],
            "annotated_frame": base64.b64encode(cv2.imencode('.jpg', annotated_frame)[1]).decode()
        }

    def generate_feedback(self, exercise_type, current_angles, reference_angles):
        """현재 자세에 대한 피드백 생성"""
        feedback = []
        
        for angle_name, ref_angle in reference_angles.items():
            if angle_name not in current_angles:
                continue
                
            diff = current_angles[angle_name] - ref_angle
            if abs(diff) > 15:
                if exercise_type == "SQUAT":
                    if angle_name == "knee_angle" and diff > 0:
                        feedback.append("무릎을 더 굽히세요")
                    elif angle_name == "hip_angle" and diff > 0:
                        feedback.append("엉덩이를 더 낮추세요")
                elif exercise_type == "PUSH_UP":
                    if angle_name == "elbow_angle" and diff > 0:
                        feedback.append("팔을 더 굽히세요")
                    elif angle_name == "body_line" and abs(diff) > 10:
                        feedback.append("허리를 일직선으로 유지하세요")
                
        return feedback

current_exercise_type = "SQUAT"

@sio.event
async def connect(sid, environ):
    print(f'Client connected: {sid}')
    global is_connected
    is_connected = True

@sio.event
async def disconnect(sid):
    print(f'Client disconnected: {sid}')
    global is_connected
    is_connected = False

@sio.event
async def exercise_change(sid, data):
    global current_exercise_type
    current_exercise_type = data["exerciseType"]
    print(f'Exercise changed to: {current_exercise_type}')

async def analyze_and_emit():
    analyzer = ExerciseAnalyzer()
    cap = cv2.VideoCapture(0)
    frame_count = 0
    
    # 카메라 설정
    cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
    cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
    cap.set(cv2.CAP_PROP_FPS, 30)
    
    if not cap.isOpened():
        print("Error: Could not open camera")
        return

    print("\nStarting exercise analysis... Press 'q' to quit")
    
    try:
        while True:
            frame_count += 1
            ret, frame = cap.read()
            if not ret:
                print("Error: Could not read frame")
                await asyncio.sleep(0.1)
                continue

            try:
                # 프레임 표시
                cv2.imshow('Exercise Analysis', frame)
                if cv2.waitKey(1) & 0xFF == ord('q'):
                    print("\nStopping analysis...")
                    break

                # 매 100프레임마다 상태 출력
                if frame_count % 100 == 0:
                    print(f"\nProcessed {frame_count} frames")

                result = analyzer.analyze_frame(frame, current_exercise_type)
                if result is not None:
                    print("\n" + "="*50)
                    print(f"Frame: {frame_count}")
                    print(f"Exercise Type: {result['exercise_type']}")
                    print(f"Current Phase: {result['current_phase']}")
                    print(f"Overall Accuracy: {result['overall_accuracy']:.2f}%")
                    print("\nAngles:")
                    for angle_name, angle_value in result['current_angles'].items():
                        print(f"  {angle_name}: {angle_value:.2f}°")
                    print("="*50)
                    
                    if result.get('feedback'):
                        print("\nFeedback:", ", ".join(result['feedback']))
                else:
                    print("\rWaiting for pose detection...", end="", flush=True)
                
            except Exception as inner_e:
                print(f"\rFrame {frame_count} processing error: {str(inner_e)}", end="", flush=True)
                continue
            
            await asyncio.sleep(0.03)

    except Exception as e:
        print(f"\nOuter error in analyze_and_emit: {str(e)}")
        print(f"Error occurred at frame {frame_count}")
    finally:
        cap.release()
        cv2.destroyAllWindows()
        print("\nAnalysis stopped.")

async def cleanup(app):
    print("Cleaning up resources...")
    if hasattr(app, 'analyzer'):
        app.analyzer.pose.close()
    cv2.destroyAllWindows()

async def start_server():
    app.on_cleanup.append(cleanup)
    
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, 'localhost', 8000)
    await site.start()
    
    print("Server started at http://localhost:8000")
    
    try:
        analyze_task = asyncio.create_task(analyze_and_emit())
        await asyncio.gather(
            analyze_task,
            asyncio.Future()  # 서버를 계속 실행 상태로 유지
        )
    except asyncio.CancelledError:
        print("Server shutting down...")
    finally:
        await runner.cleanup()

if __name__ == '__main__':
    try:
        asyncio.run(start_server())
    except KeyboardInterrupt:
        print("\nServer stopped by user")