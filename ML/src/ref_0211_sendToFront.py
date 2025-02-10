import json
import logging
import asyncio
import os
from datetime import datetime
from fastapi import FastAPI, Request, HTTPException
from fastapi.responses import JSONResponse
from aiortc import RTCPeerConnection, RTCSessionDescription, RTCDataChannel
from fastapi.middleware.cors import CORSMiddleware

# 로깅 설정
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("exercise-webrtc")

# MediaPipe Pose 키포인트 매핑 (필요 시 사용)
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

########################################################################
# ExerciseAnalyzer 클래스 (운동 분석 및 개수 세기)
########################################################################

class ExerciseAnalyzer:
    def __init__(self):
        # 정적/동적 운동 구분
        self.static_exercises = {'플랭크'}
        self.dynamic_exercises = {
            '버피', '점프 스쿼트', '점핑 잭', '팔굽혀펴기', 
            '맨손 데드리프트', '런지', '스쿼트', '마운틴 클라이머', '니업'
        }
        
        # 운동 상태 저장 (현재 운동, 반복 횟수, 정확도 누적 등)
        self.exercise_states = {
            'current_exercise': None,
            'rep_count': 0,
            'accuracy_sum': 0.0,
            'accuracy_count': 0,
            'phase': 'ready',       # "ready", "down", "up" (단순 세분화용)
            'prev_angles': None,
            'start_time': None,
            'last_minute_reset': None,
            'current_minute_stats': {
                'rep_count': 0,
                'accuracy_sum': 0.0,
                'accuracy_count': 0
            },
            'last_minute_result': None,
            'last_side': None        # 런지, 마운틴 클라이머처럼 번갈아 사용하는 경우 기록
        }
        
        # 운동별 임계값 설정  
        self.exercise_thresholds = {
            '스쿼트': {'knee_angle': 130},
            '런지': {'knee_angle': 120},
            '버피': {'hip_angle': 150},
            '점프 스쿼트': {'knee_angle': 140},
            '맨손 데드리프트': {'hip_angle': 160},
            '마운틴 클라이머': {'knee_angle': 90},
            '니업': {'knee_angle': 90},
            '점핑 잭': {'leg_spread_angle': 45},
            '팔굽혀펴기': {'elbow_angle': 90}
        }
        
        # 동적 운동 최소 정확도 기준 (프론트에서 업데이트 가능)
        self.min_accuracy = 10

        # 모든 운동 진리값 정보가 담긴 단일 JSON 파일 설정
        self.truth_values_dir = r"C:\Users\gmltj\Desktop\S12P11E202\ML\data\truth_values"
        self.truth_filename = "exercise_templates_prev_one.json"
        self.loaded_truth = None

    def _convert_exercise_type(self, exercise_type):
        """한국어 운동 이름을 영어로 변환하는 함수"""
        mapping = {
            "플랭크": "plank",
            "버피": "burpee",
            "점프 스쿼트": "jump squat",
            "점핑 잭": "jumping jack",
            "팔굽혀펴기": "pushup",
            "맨손 데드리프트": "deadlift",
            "런지": "lunge",
            "스쿼트": "squat",
            "마운틴 클라이머": "mountain climber",
            "니업": "knee up"
        }
        return mapping.get(exercise_type, exercise_type)
    
    def is_static_exercise(self, exercise_type):
        return exercise_type in self.static_exercises

    def _load_truth_values_for_exercise(self, exercise_type):
        """
        단일 JSON 파일에서 모든 운동 정보를 로드한 후,
        exercise_type에 해당하는 정보를 반환.
        """
        if self.loaded_truth is None:
            try:
                path = os.path.join(self.truth_values_dir, self.truth_filename)
                with open(path, "r") as f:
                    self.loaded_truth = json.load(f)
                logger.info(f"Loaded all truth values from {path}")
            except Exception as e:
                logger.error(f"Error loading truth values file: {e}")
                self.loaded_truth = {}
        return self.loaded_truth.get(exercise_type, None)

    def _check_minute_completion(self):
        """1분 경과 여부를 확인하고, 경과 시 내부 상태 갱신 후 결과 반환"""
        current_time = datetime.now()
        minute_completed = False
        
        if self.exercise_states['start_time'] is None:
            self.exercise_states['start_time'] = current_time
            self.exercise_states['last_minute_reset'] = current_time
            return minute_completed, None
        
        elapsed = (current_time - self.exercise_states['last_minute_reset']).total_seconds()
        if elapsed >= 60:
            minute_completed = True
            stats = self.exercise_states['current_minute_stats']
            avg_accuracy = stats['accuracy_sum'] / stats['accuracy_count'] if stats['accuracy_count'] > 0 else 0
            self.exercise_states['last_minute_result'] = {
                'minute_number': int((current_time - self.exercise_states['start_time']).total_seconds() / 60),
                'rep_count': stats['rep_count'] if not self.is_static_exercise(self.exercise_states['current_exercise']) else None,
                'average_accuracy': round(avg_accuracy, 2)
            }
            # 초기화
            self.exercise_states['current_minute_stats'] = {
                'rep_count': 0,
                'accuracy_sum': 0.0,
                'accuracy_count': 0
            }
            self.exercise_states['last_minute_reset'] = current_time
            return minute_completed, self.exercise_states['last_minute_result']
        return minute_completed, None

    def _compute_relative_accuracy(self, current_angles, accuracy, exercise_type):
        """진리값을 기반으로 상대 정확도 산출 (기본: 100에서 오차 비율을 차감)"""
        computed = accuracy if accuracy is not None else 0
        truth_data = self._load_truth_values_for_exercise(exercise_type)
        if exercise_type in self.exercise_thresholds:
            primary_angle = list(self.exercise_thresholds[exercise_type].keys())[0]
        else:
            primary_angle = None
        if truth_data and primary_angle:
            angle_index = None
            for idx, angle_def in enumerate(truth_data.get("angles", [])):
                if angle_def[0] == primary_angle:
                    angle_index = idx
                    break
            if angle_index is not None:
                template_list = truth_data.get("template", [])
                if len(template_list) > angle_index and template_list[angle_index]:
                    truth_array = template_list[angle_index]
                    frame_index = (self.exercise_states['accuracy_count'] - 1) % len(truth_array)
                    truth_angle = truth_array[frame_index]
                    if truth_angle != 0:
                        computed = max(0, 100 - (abs(current_angles.get(primary_angle, 0) - truth_angle) / truth_angle * 100))
                    else:
                        computed = 100
        return computed

    def analyze_exercise(self, exercise_type, current_angles, accuracy):
        """
        운동별 분석 및 개수 카운트  
         - 정적 운동: 단순히 accuracy 누적  
         - 동적 운동: 운동 종류에 따라 서로 다른 로직을 적용  
        반환: (current_stats, minute_result)
        """
        if exercise_type != self.exercise_states['current_exercise']:
            self._reset_exercise_state(exercise_type)
        minute_completed, minute_result = self._check_minute_completion()
        if self.is_static_exercise(exercise_type):
            current_stats = self._analyze_static_exercise(accuracy)
        else:
            # 운동 종류에 따라 분기
            if exercise_type == "스쿼트":
                current_stats = self._analyze_squat(current_angles, accuracy)
            elif exercise_type == "런지":
                current_stats = self._analyze_lunge(current_angles, accuracy)
            elif exercise_type == "마운틴 클라이머":
                current_stats = self._analyze_mountain_climber(current_angles, accuracy)
            elif exercise_type == "버피":
                current_stats = self._analyze_burpee(current_angles, accuracy)
            elif exercise_type == "점프 스쿼트":
                current_stats = self._analyze_jump_squat(current_angles, accuracy)
            elif exercise_type == "맨손 데드리프트":
                current_stats = self._analyze_deadlift(current_angles, accuracy)
            elif exercise_type == "팔굽혀펴기":
                current_stats = self._analyze_pushup(current_angles, accuracy)
            elif exercise_type == "점핑 잭":
                current_stats = self._analyze_jumping_jack(current_angles, accuracy)
            elif exercise_type == "니업":
                current_stats = self._analyze_knee_up(current_angles, accuracy)
            else:
                current_stats = self._analyze_dynamic_exercise(current_angles, accuracy)
        return current_stats, minute_result

    def _reset_exercise_state(self, exercise_type):
        """운동 종류가 변경될 때 상태 초기화 (last_side도 초기화)"""
        now = datetime.now()
        self.exercise_states = {
            'current_exercise': exercise_type,
            'rep_count': 0,
            'accuracy_sum': 0.0,
            'accuracy_count': 0,
            'phase': 'ready',
            'prev_angles': None,
            'start_time': now,
            'last_minute_reset': now,
            'current_minute_stats': {
                'rep_count': 0,
                'accuracy_sum': 0.0,
                'accuracy_count': 0
            },
            'last_minute_result': None,
            'last_side': None
        }

    def _analyze_static_exercise(self, accuracy):
        """플랭크 등 정적 운동은 accuracy 누적만 수행"""
        if accuracy is not None:
            self.exercise_states['accuracy_sum'] += accuracy
            self.exercise_states['accuracy_count'] += 1
            self.exercise_states['current_minute_stats']['accuracy_sum'] += accuracy
            self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        avg = (self.exercise_states['accuracy_sum'] / self.exercise_states['accuracy_count']) if self.exercise_states['accuracy_count'] > 0 else 0
        return {
            'exercise_type': self.exercise_states['current_exercise'],
            'total_stats': {
                'rep_count': None,
                'average_accuracy': round(avg, 2)
            },
            'in_progress': {
                'rep_count': None,
                'elapsed_time': (datetime.now() - self.exercise_states['last_minute_reset']).total_seconds()
            }
        }
    def _analyze_dynamic_exercise(self, current_angles, accuracy):
        """
        기본 동적 운동 분석 함수 (세부 운동별 로직이 없는 경우 사용)
        여기서는 단순히 accuracy를 누적하고 rep_count를 증가시킵니다.
        """
        # 상대 정확도 계산 (이미 구현한 _compute_relative_accuracy 사용)
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, self.exercise_states['current_exercise'])
        # 누적 값 업데이트
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        # 조건 만족 시 반복 증가 (여기서는 단순히 comp_acc 기준으로 처리)
        if comp_acc >= self.min_accuracy:
            self.exercise_states['rep_count'] += 1
            self.exercise_states['current_minute_stats']['rep_count'] += 1
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _get_current_state(self):
        """현재 운동 상태 반환 (누적 정확도, 반복 횟수 등)"""
        total_avg_accuracy = 0
        if self.exercise_states['accuracy_count'] > 0:
            total_avg_accuracy = self.exercise_states['accuracy_sum'] / self.exercise_states['accuracy_count']
        return {
            'exercise_type': self._convert_exercise_type(self.exercise_states['current_exercise']),
            'total_stats': {
                'rep_count': self.exercise_states['rep_count'],
                'average_accuracy': round(total_avg_accuracy, 2)
            },
            'in_progress': {
                'rep_count': self.exercise_states['current_minute_stats']['rep_count'],
                'elapsed_time': (datetime.now() - self.exercise_states['last_minute_reset']).total_seconds()
            }
        }
    
    # --- 동적 운동별 개별 로직 구현 ---

    def _analyze_squat(self, current_angles, accuracy):
        threshold = self.exercise_thresholds["스쿼트"]["knee_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, "스쿼트")
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        curr = current_angles.get("knee_angle", 0)
        if self.exercise_states['phase'] == 'ready':
            if curr < threshold:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if curr > threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['phase'] = 'up'
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'ready'
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_burpee(self, current_angles, accuracy):
        threshold = self.exercise_thresholds["버피"]["hip_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, "버피")
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        curr = current_angles.get("hip_angle", 0)
        if self.exercise_states['phase'] == 'ready':
            if curr < threshold:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if curr > threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['phase'] = 'up'
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'ready'
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_jump_squat(self, current_angles, accuracy):
        threshold = self.exercise_thresholds["점프 스쿼트"]["knee_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, "점프 스쿼트")
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        curr = current_angles.get("knee_angle", 0)
        if self.exercise_states['phase'] == 'ready':
            if curr < threshold:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if curr > threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['phase'] = 'up'
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'ready'
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_deadlift(self, current_angles, accuracy):
        threshold = self.exercise_thresholds["맨손 데드리프트"]["hip_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, "맨손 데드리프트")
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        curr = current_angles.get("hip_angle", 0)
        if self.exercise_states['phase'] == 'ready':
            if curr < threshold:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if curr > threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['phase'] = 'up'
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'ready'
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_pushup(self, current_angles, accuracy):
        threshold = self.exercise_thresholds["팔굽혀펴기"]["elbow_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, "팔굽혀펴기")
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        curr = current_angles.get("elbow_angle", 0)
        if self.exercise_states['phase'] == 'ready':
            if curr < threshold:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if curr > threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['phase'] = 'up'
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'ready'
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_jumping_jack(self, current_angles, accuracy):
        threshold = self.exercise_thresholds["점핑 잭"]["leg_spread_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, "점핑 잭")
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        curr = current_angles.get("leg_spread_angle", 0)
        if self.exercise_states['phase'] == 'ready':
            if curr < threshold:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if curr > threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['phase'] = 'up'
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'ready'
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_knee_up(self, current_angles, accuracy):
        threshold = self.exercise_thresholds["니업"]["knee_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, "니업")
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        curr = current_angles.get("knee_angle", 0)
        if self.exercise_states['phase'] == 'ready':
            if curr < threshold:
                self.exercise_states['phase'] = 'down'
        elif self.exercise_states['phase'] == 'down':
            if curr > threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['phase'] = 'up'
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states['phase'] = 'ready'
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_lunge(self, current_angles, accuracy):
        threshold = self.exercise_thresholds["런지"]["knee_angle"]
        comp_acc = self._compute_relative_accuracy(current_angles, accuracy, "런지")
        self.exercise_states['accuracy_sum'] += comp_acc
        self.exercise_states['accuracy_count'] += 1
        self.exercise_states['current_minute_stats']['accuracy_sum'] += comp_acc
        self.exercise_states['current_minute_stats']['accuracy_count'] += 1
        left = current_angles.get("LEFT_KNEE", 0)
        right = current_angles.get("RIGHT_KNEE", 0)
        # 번갈아 움직임을 감지하기 위해 last_side 사용
        if self.exercise_states["last_side"] is None:
            self.exercise_states["last_side"] = "LEFT" if left < right else "RIGHT"
        else:
            if self.exercise_states["last_side"] == "LEFT" and right < threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states["last_side"] = "RIGHT"
            elif self.exercise_states["last_side"] == "RIGHT" and left < threshold and comp_acc >= self.min_accuracy:
                self.exercise_states['rep_count'] += 1
                self.exercise_states['current_minute_stats']['rep_count'] += 1
                self.exercise_states["last_side"] = "LEFT"
        self.exercise_states['prev_angles'] = current_angles
        return self._get_current_state()

    def _analyze_mountain_climber(self, current_angles, accuracy):
        # 마운틴 클라이머도 런지와 동일한 로직으로 처리 (번갈아 왼쪽/오른쪽 무릎 감지)
        return self._analyze_lunge(current_angles, accuracy)

    def _get_current_state(self):
        total = self.exercise_states['accuracy_sum'] / self.exercise_states['accuracy_count'] if self.exercise_states['accuracy_count'] > 0 else 0
        if self.exercise_states['accuracy_count'] > 0:
            total_avg_accuracy = self.exercise_states['accuracy_sum'] / self.exercise_states['accuracy_count']
        # 여기서 한국어 운동 이름을 영어로 변환하여 전송
        return {
            'exercise_type': self._convert_exercise_type(self.exercise_states['current_exercise']),
            'total_stats': {
                'rep_count': self.exercise_states['rep_count'],
                'average_accuracy': round(total_avg_accuracy, 2)
            },
            'in_progress': {
                'rep_count': self.exercise_states['current_minute_stats']['rep_count'],
                'elapsed_time': (datetime.now() - self.exercise_states['last_minute_reset']).total_seconds()
            }
        }

########################################################################
# 전역 Analyzer 인스턴스 생성
########################################################################

analyzer = ExerciseAnalyzer()

########################################################################
# WebRTC DataChannel 주기 업데이트 (2초 주기, 1분 단위 결과 포함)
########################################################################

async def periodic_sender(dc: RTCDataChannel, analyzer: ExerciseAnalyzer):
    try:
        while True:
            await asyncio.sleep(2)
            if dc.readyState != "open":
                break

            update_message = {"type": "periodic_update"}
            total_avg_accuracy = 0
            if analyzer.is_static_exercise(analyzer.exercise_states['current_exercise']):
                tot = analyzer.exercise_states['accuracy_sum'] / analyzer.exercise_states['accuracy_count'] if analyzer.exercise_states['accuracy_count'] > 0 else 0
                update_message.update({
                    "exercise_type": analyzer.exercise_states['current_exercise'],
                    "average_accuracy": round(tot, 2)
                })
            else:
                current_state = analyzer._get_current_state()
                update_message.update(current_state)
            
            minute_completed, minute_result = analyzer._check_minute_completion()
            if minute_completed and minute_result:
                minute_message = {
                    "type": "minute_result",
                    "data": minute_result
                }
                try:
                    dc.send(json.dumps(minute_message))
                except Exception as e:
                    logger.error(f"Error sending minute result: {e}")
            try:
                dc.send(json.dumps(update_message))
            except Exception as e:
                logger.error(f"Error sending periodic update: {e}")
    except Exception as e:
        logger.error(f"Error in periodic_sender: {e}")

########################################################################
# FastAPI + WebRTC (SDP offer/answer 및 DataChannel 처리)
########################################################################

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
@app.post("/offer")
async def offer(request: Request):
    params = await request.json()
    if "sdp" not in params or "type" not in params:
        raise HTTPException(status_code=400, detail="Invalid SDP offer")
    offer = RTCSessionDescription(sdp=params["sdp"], type=params["type"])
    pc = RTCPeerConnection()

    @pc.on("datachannel")
    def on_datachannel(channel: RTCDataChannel):
        logger.info(f"DataChannel created: {channel.label}")
        asyncio.create_task(periodic_sender(channel, analyzer))

        @channel.on("message")
        async def on_message(message):
            try:
                msg = json.loads(message)
            except Exception as e:
                logger.error(f"Error parsing message: {e}")
                return
            response = {}
            # 운동 종류 업데이트
            if "exercise_type" in msg:
                ex_type = msg["exercise_type"]
                analyzer._reset_exercise_state(ex_type)
                response["message"] = f"운동 종류가 {ex_type}(으)로 업데이트되었습니다."
            # 파라미터 업데이트
            if "update_param" in msg:
                params = msg["update_param"]
                curr_ex = analyzer.exercise_states['current_exercise']
                if curr_ex in analyzer.exercise_thresholds:
                    primary_key = list(analyzer.exercise_thresholds[curr_ex].keys())[0]
                    new_threshold = params.get("threshold", analyzer.exercise_thresholds[curr_ex][primary_key])
                    analyzer.exercise_thresholds[curr_ex][primary_key] = new_threshold
                    response["message"] = f"임계값이 {new_threshold}으로 업데이트되었습니다."
                if "min_accuracy" in params:
                    analyzer.min_accuracy = params["min_accuracy"]
                    response["message"] = f"최소 정확도 기준이 {params['min_accuracy']}로 업데이트되었습니다."
            # 프레임 데이터 처리
            if "frame_accuracy" in msg:
                frame_acc = float(msg["frame_accuracy"])
                curr_angles = msg.get("current_angles", {})
                _ = msg.get("exercise_complete", False)
                curr_stats, minute_result = analyzer.analyze_exercise(
                    analyzer.exercise_states['current_exercise'],
                    curr_angles,
                    frame_acc
                )
                response.update(curr_stats)
                if minute_result:
                    response["minute_result"] = minute_result
            channel.send(json.dumps(response))

    await pc.setRemoteDescription(offer)
    answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)
    return JSONResponse({"sdp": pc.localDescription.sdp, "type": pc.localDescription.type})