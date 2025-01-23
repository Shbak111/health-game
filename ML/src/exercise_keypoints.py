# mid_hip을 left/right_hip을 이용해 계산합니다.
def calculate_mid_hip(left_hip, right_hip):
    return {
        'x': (left_hip.x + right_hip.x) / 2,
        'y': (left_hip.y + right_hip.y) / 2,
        'z': (left_hip.z + right_hip.z) / 2,
        'visibility': min(left_hip.visibility, right_hip.visibility)
    }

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
            'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
            'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
            'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
            'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
        ],
        'angles': [
            ('hip_angle', ('LEFT_HIP', 'RIGHT_HIP', 'LEFT_KNEE')),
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
            'LEFT_HIP', 'RIGHT_HIP',          # 23, 24
            'LEFT_KNEE', 'RIGHT_KNEE',        # 25, 26
            'LEFT_ANKLE', 'RIGHT_ANKLE',      # 27, 28
            'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
        ],
        'angles': [
            ('hip_angle', ('LEFT_HIP', 'RIGHT_HIP', 'LEFT_KNEE')),
            ('knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
            ('ankle_angle', ('LEFT_KNEE', 'LEFT_ANKLE', 'LEFT_FOOT_INDEX'))
        ]
    },
    'LUNGE': {
        'keypoints': [
            'NOSE',                          # 0
            'LEFT_HIP', 'RIGHT_HIP',        # 23, 24
            'LEFT_KNEE', 'RIGHT_KNEE',      # 25, 26
            'LEFT_ANKLE', 'RIGHT_ANKLE',    # 27, 28
            'LEFT_FOOT_INDEX', 'RIGHT_FOOT_INDEX'  # 31, 32
        ],
        'angles': [
            ('front_knee_angle', ('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')),
            ('back_knee_angle', ('RIGHT_HIP', 'RIGHT_KNEE', 'RIGHT_ANKLE')),
            ('hip_angle', ('LEFT_HIP', 'RIGHT_HIP', 'LEFT_KNEE'))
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