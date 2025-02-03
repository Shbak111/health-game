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
import tensorflow as tf
from tensorflow.keras.models import load_model
from pathlib import Path

#웹캠 대신 이미지를 로드할 때 쓸 PIL
from PIL import Image

# Socket.IO 서버 생성
sio = socketio.AsyncServer(cors_allowed_origins='*', async_mode='aiohttp')
app = web.Application()
sio.attach(app)

class ExercisePhaseAnalyzer:
    def __init__(self, exercise_type = "SQUAT"):
        self.debug_mode = False
        self.record_transitions = False
        self.exercise_type = exercise_type
        # Mediapipe 설정
        self.mp_pose = mp.solutions.pose
        self.pose = self.mp_pose.Pose(
            static_image_mode=False,
            model_complexity=2,
            smooth_landmarks=True,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5
        )
        
        # 현재 파일의 경로를 기준으로 상대 경로 설정
        current_dir = os.path.dirname(os.path.abspath(__file__))
        parent_dir = os.path.dirname(current_dir)
        
        # 모델과 템플릿 파일 경로
        model_path = os.path.join(parent_dir, 'data', 'truth_values', 'exercise_phase_classifier.h5')
        template_path = os.path.join(parent_dir, 'data', 'truth_values', 'exercise_templates.json')
        
        print(f"Loading model from: {model_path}")
        print(f"Loading templates from: {template_path}")
        
        # 모델과 템플릿 로드
        self.model = load_model(model_path)
        with open(template_path, 'r', encoding='utf-8') as f:
            self.templates = json.load(f)
        
        # 시퀀스 및 위상 관련 변수
        self.sequence_buffer = []
        self.max_seq_length = 6
        self.feature_dim = 5
        self.phase_history = []
        self.phase_buffer = []
        self.buffer_size = 15  # 버퍼 크기 조정
        
        # 각도 범위 정의
        self.angle_ranges = {
            'hip_angle': {'min': 0, 'max': 180},
            'knee_angle': {'min': 0, 'max': 180},
            'ankle_angle': {'min': 0, 'max': 180}
        }
        
        # 위상 전환 관련 변수
        self.last_phase = None
        self.phase_confidence = 0
        self.min_confidence_threshold = 0.35
        self.last_transition_time = datetime.now()
        self.min_phase_duration = 0.2  # 최소 위상 지속 시간 (초)
        
        # 각도 스무딩을 위한 버퍼
        self.angle_buffers = {
            'hip_angle': [],
            'knee_angle': [],
            'ankle_angle': []
        }
        self.angle_buffer_size = 7

    def calculate_angle(self, landmarks, p1_name, p2_name, p3_name):
        """세 점 사이의 각도 계산"""
        p1_idx = KEYPOINT_DICT[p1_name]
        p2_idx = KEYPOINT_DICT[p2_name]
        p3_idx = KEYPOINT_DICT[p3_name]
        
        p1 = np.array([landmarks[p1_idx].x, landmarks[p1_idx].y])
        p2 = np.array([landmarks[p2_idx].x, landmarks[p2_idx].y])
        p3 = np.array([landmarks[p3_idx].x, landmarks[p3_idx].y])
        
        # 벡터 계산
        v1 = p1 - p2
        v2 = p3 - p2
        
        # 각도 계산
        cosine_angle = np.dot(v1, v2) / (np.linalg.norm(v1) * np.linalg.norm(v2))
        angle = np.arccos(np.clip(cosine_angle, -1.0, 1.0))
        
        # 라디안을 각도로 변환
        angle = np.degrees(angle)
        return angle
    
    def smooth_angle(self, angle_name, new_angle):
        """각도값 스무딩"""
        buffer = self.angle_buffers[angle_name]
        buffer.append(new_angle)
        if len(buffer) > self.angle_buffer_size:
            buffer.pop(0)

        # 가중치 적용 (최근 값에 더 높은 가중치)
        weights = np.exp(np.linspace(0, 1, len(buffer)))
        weighted_mean = np.average(buffer, weights=weights)
        return weighted_mean

    def is_valid_angle_change(self, prev_angles, curr_angles):
        """각도 변화가 물리적으로 가능한지 검증"""
        max_angle_change = 40  # 한 프레임당 최대 각도 변화
        
        for angle_name in prev_angles:
            if abs(curr_angles[angle_name] - prev_angles[angle_name]) > max_angle_change:
                return False
        return True

    def calculate_phase_confidence(self, probabilities):
        """위상 예측 신뢰도 계산"""
        sorted_probs = sorted(probabilities, reverse=True)
        confidence = sorted_probs[0] - sorted_probs[1]  # 1위와 2위의 차이
        return confidence

    def preprocess_landmarks(self, landmarks):
        """랜드마크를 모델 입력용 특성 벡터로 변환"""
        hip_angle = self.calculate_angle(landmarks, 'LEFT_SHOULDER', 'LEFT_HIP', 'LEFT_KNEE')
        knee_angle = self.calculate_angle(landmarks, 'LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')
        ankle_angle = self.calculate_angle(landmarks, 'LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX')
        
        # 상대적 높이 계산
        hip_y = landmarks[KEYPOINT_DICT['LEFT_HIP']].y
        knee_y = landmarks[KEYPOINT_DICT['LEFT_KNEE']].y
        ankle_y = landmarks[KEYPOINT_DICT['LEFT_ANKLE']].y
        
        features = np.array([
            hip_angle / 180.0,
            knee_angle / 180.0,
            ankle_angle / 180.0,
            (knee_y - hip_y),
            (ankle_y - knee_y)
        ])
        
        return features, {'hip_angle': hip_angle, 'knee_angle': knee_angle, 'ankle_angle': ankle_angle}
    
    def check_phase_transition_conditions(self, angles, current_phase, exercise_type):
        """templates와 각도 변화를 기반으로 한 phase 전환 검증"""
        if current_phase is None:
            return "1"

        # templates에서 현재 phase의 기준값 가져오기
        exercise_data = self.templates["exercises"][exercise_type]
        current_phase_data = exercise_data["phases"][current_phase]
        
        # 다음 phase 번호 계산
        next_phase = str(int(current_phase) + 1) if int(current_phase) < 7 else "1"
        next_phase_data = exercise_data["phases"][next_phase]

        # 현재 각도와 templates 각도 비교
        current_diff = 0
        next_diff = 0
        total_angles = 0

        for angle_name, target in current_phase_data["reference_angles"].items():
            if angle_name in angles:
                current_angle = angles[angle_name]
                tolerance = current_phase_data["tolerance"][angle_name]
                
                # 현재 phase와의 차이
                current_diff += abs(current_angle - target)
                
                # 다음 phase와의 차이
                next_target = next_phase_data["reference_angles"][angle_name]
                next_diff += abs(current_angle - next_target)
                
                total_angles += 1

        # 평균 차이 계산
        if total_angles > 0:
            current_diff /= total_angles
            next_diff /= total_angles
            
            # 다음 phase가 현재보다 더 적합한 경우 전환
            if next_diff < current_diff:
                if self.debug_mode:
                    print(f"Phase transition suggested: {current_phase} -> {next_phase}")
                    print(f"Current diff: {current_diff:.2f}, Next diff: {next_diff:.2f}")
                return next_phase

        return current_phase

        
    def validate_phase_transition(self, current_phase, predicted_phase, confidence, angles):
        """개선된 phase 전환 검증"""
        # 초기화 단계
        if current_phase is None:
            self.last_phase = "1"
            return True
            
        # 최소 시간 체크
        time_since_last_transition = (datetime.now() - self.last_transition_time).total_seconds()
        if time_since_last_transition < 0.15:
            return False

        # 이전 각도 기록 초기화 (필요한 경우)
        if not hasattr(self, 'prev_angles'):
            self.prev_angles = angles
            return False

        # 각도 변화량 계산
        angle_changes = {
            name: angles[name] - self.prev_angles.get(name, angles[name])
            for name in angles
        }

        # 각도 변화 방향성 확인
        major_angles = ['hip_angle', 'knee_angle']
        angle_trends = [
            angle_changes[angle] for angle in major_angles
            if angle in angle_changes
        ]

        # 일관된 변화 방향 확인
        if len(angle_trends) >= 2:
            all_decreasing = all(change < -2 for change in angle_trends)
            all_increasing = all(change > 2 for change in angle_trends)
            
            if all_decreasing and int(current_phase) < 4:
                # 하강 중이고 아직 최저점 전이면 phase 진행
                suggested_phase = str(int(current_phase) + 1)
                if self.debug_mode:
                    print(f"Descending motion detected. Suggesting phase: {suggested_phase}")
                return True
                
            elif all_increasing and int(current_phase) >= 4:
                # 상승 중이고 최저점 이후면 phase 진행
                suggested_phase = str(int(current_phase) + 1) if int(current_phase) < 7 else "1"
                if self.debug_mode:
                    print(f"Ascending motion detected. Suggesting phase: {suggested_phase}")
                return True

        # templates 기반 검증
        suggested_phase = self.check_phase_transition_conditions(angles, current_phase, self.exercise_type)
        if suggested_phase != current_phase:
            if predicted_phase == suggested_phase:
                if self.debug_mode:
                    print(f"Phase transition validated by both model and templates")
                return True
            elif abs(int(predicted_phase) - int(suggested_phase)) <= 1:
                if self.debug_mode:
                    print(f"Phase transition allowed within tolerance range")
                return True

        # 현재 각도 저장
        self.prev_angles = angles.copy()
        
        return False

    def get_phase_progress(self, angles, current_phase, exercise_type):
        """현재 phase 내에서의 진행도 계산"""
        if current_phase is None:
            return 0

        exercise_data = self.templates["exercises"][exercise_type]
        current_phase_data = exercise_data["phases"][current_phase]
        next_phase = str(int(current_phase) + 1) if int(current_phase) < 7 else "1"
        next_phase_data = exercise_data["phases"][next_phase]

        progress = 0
        total_metrics = 0

        for angle_name in angles:
            if (angle_name in current_phase_data["reference_angles"] and 
                angle_name in next_phase_data["reference_angles"]):
                
                start = current_phase_data["reference_angles"][angle_name]
                end = next_phase_data["reference_angles"][angle_name]
                current = angles[angle_name]
                
                if abs(end - start) > 0.1:  # 의미 있는 변화가 있는 경우만
                    prog = (current - start) / (end - start)
                    progress += min(max(prog, 0), 1)  # 0과 1 사이로 제한
                    total_metrics += 1

        return (progress / total_metrics * 100) if total_metrics > 0 else 0

    def analyze_frame(self, frame, exercise_type):
        """프레임 분석 및 단계 예측"""
        rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        results = self.pose.process(rgb_frame)
        
        if not results.pose_landmarks:
            return None

        # 특성 추출 및 각도 계산
        features, current_angles = self.preprocess_landmarks(results.pose_landmarks.landmark)
        
        # 각도 스무딩
        smoothed_angles = {}
        for angle_name, angle_value in current_angles.items():
            smoothed_angles[angle_name] = self.smooth_angle(angle_name, angle_value)
        
        # 이전 각도가 있다면 변화량 검증
        if hasattr(self, 'prev_angles'):
            if not self.is_valid_angle_change(self.prev_angles, smoothed_angles):
                return None
        self.prev_angles = smoothed_angles
        
        # 시퀀스 버퍼 업데이트
        self.sequence_buffer.append(features)
        if len(self.sequence_buffer) > self.max_seq_length:
            self.sequence_buffer.pop(0)
        
        if len(self.sequence_buffer) < self.max_seq_length:
            return None
            
        # 모델 예측
        sequence = np.array(self.sequence_buffer)
        padded_sequence = np.zeros((self.max_seq_length, self.feature_dim))
        padded_sequence[:sequence.shape[0], :sequence.shape[1]] = sequence
        
        model_input = np.expand_dims(padded_sequence, axis=0)
        phase_probabilities = self.model.predict(model_input, verbose=0)[0]
        
        # 신뢰도 계산
        confidence = self.calculate_phase_confidence(phase_probabilities)
        predicted_phase = str(np.argmax(phase_probabilities) + 1)
        
        # 위상 전환 검증
        if self.validate_phase_transition(self.last_phase, predicted_phase, confidence, smoothed_angles):
            suggested_phase = self.check_phase_transition_conditions(smoothed_angles, self.last_phase, exercise_type)
            if suggested_phase is not None:
                self.last_phase = suggested_phase
                self.last_transition_time = datetime.now()
                print(f"\nPhase transition: {self.last_phase} -> {suggested_phase}")
                print(f"Hip angle: {smoothed_angles['hip_angle']:.2f}, Knee angle: {smoothed_angles['knee_angle']:.2f}")
        elif self.last_phase is not None:
            predicted_phase = self.last_phase
        
        # 포즈 시각화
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
            "predicted_phase": predicted_phase,
            "phase_probabilities": {
                f"phase_{i+1}": float(prob) * 100 
                for i, prob in enumerate(phase_probabilities)
            },
            "current_angles": smoothed_angles,
            "confidence": confidence * 100,
            "annotated_frame": base64.b64encode(cv2.imencode('.jpg', annotated_frame)[1]).decode()
        }

# KEYPOINT_DICT는 기존 코드에서 그대로 사용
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

@sio.event
async def connect(sid, environ):
    print(f'Client connected: {sid}')

@sio.event
async def disconnect(sid):
    print(f'Client disconnected: {sid}')

#웹캠대신 gif를 사용할 때 사용할 메서드
def get_gif_frames(gif_path):
    """GIF 파일에서 프레임 추출"""
    frames = []
    try:
        gif = Image.open(gif_path)
        for frame_idx in range(gif.n_frames):
            gif.seek(frame_idx)
            # RGBA를 RGB로 변환
            rgb_frame = Image.new("RGB", gif.size, (255, 255, 255))
            rgb_frame.paste(gif, mask=gif.convert('RGBA').split()[3])
            
            # PIL Image를 OpenCV 형식으로 변환
            opencv_frame = cv2.cvtColor(np.array(rgb_frame), cv2.COLOR_RGB2BGR)
            frames.append(opencv_frame)
            
        return frames
    except Exception as e:
        print(f"Error loading GIF: {str(e)}")
        return None
    
async def analyze_and_emit():
    analyzer = ExercisePhaseAnalyzer()
    exercise_type = "SQUAT"
    #웹캠 화소 이슈로 인한 GIF 로드

    current_dir = os.path.dirname(os.path.abspath(__file__))
    parent_dir = os.path.dirname(current_dir)
    file_path = os.path.join(parent_dir, 'data', 'gifs', 'refactored', 'squat_1.gif')
    print(f"Loading file from: {file_path}")

    print("\nStarting phase analysis... Press 'q' to quit")
    # 파일 확장자 확인
    _, ext = os.path.splitext(file_path)
    
    if ext.lower() == '.gif':
        # GIF 파일 처리
        frames = get_gif_frames(file_path)
        if frames is None:
            print("Error: Could not load GIF file")
            return
            
        print(f"Loaded GIF with {len(frames)} frames")
        video_frames = frames
        use_cap = False
    else:
        # 일반 비디오 파일 처리
        cap = cv2.VideoCapture(file_path)
        if not cap.isOpened():
            print(f"Error: Could not open video file: {file_path}")
            return
        use_cap = True

    print("\nStarting phase analysis... Press 'q' to quit")
    
    frame_count = 0
    try:
        while True:
            if use_cap:
                ret, frame = cap.read()
                if not ret:
                    print("End of video file")
                    break
            else:
                if frame_count >= len(video_frames):
                    print("End of GIF file")
                    # GIF 반복을 위해 프레임 카운트 리셋
                    frame_count = 0
                frame = video_frames[frame_count]

            frame_count += 1
            try:
                # 프레임 분석
                result = analyzer.analyze_frame(frame, exercise_type)
                if result is not None:
                    # 결과 출력
                    print("\n" + "="*50)
                    print(f"Frame: {frame_count}")
                    print(f"Predicted Phase: {result['predicted_phase']}")
                    print(f"Confidence: {result['confidence']:.2f}%")
                    print("\nPhase Probabilities:")
                    for phase, prob in result['phase_probabilities'].items():
                        print(f"  {phase}: {prob:.2f}%")
                    print("\nCurrent Angles:")
                    for angle_name, angle_value in result['current_angles'].items():
                        print(f"  {angle_name}: {angle_value:.2f}°")
                    print("="*50)
                    
                    # 웹소켓으로 결과 전송
                    await sio.emit('analysis_result', result)
                
                # 프레임 표시
                cv2.imshow('Phase Analysis', frame)
                key = cv2.waitKey(30) & 0xFF  # 30ms 대기
                if key == ord('q'):
                    break
                elif key == ord('p'):  # 일시정지
                    cv2.waitKey(0)
                elif key == ord('s'):  # 프레임별 분석
                    cv2.waitKey(0)
                    
            except Exception as e:
                print(f"Error processing frame {frame_count}: {str(e)}")
                continue
            
            await asyncio.sleep(0.03)

    except Exception as e:
        print(f"Error in analyze_and_emit: {str(e)}")
    finally:
        if use_cap:
            cap.release()
        cv2.destroyAllWindows()
        print("\nAnalysis stopped.")

async def cleanup(app):
    print("Cleaning up resources...")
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