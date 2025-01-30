# 2025/01/26 변경사항
### router 기능 추가, 회원가입 페이지 구현
- main.jsx 에서 원하는 path와 element 정의하면 됨.
- Link 대신 navigate 기능으로 이동하는거 구현했음.
-> link로 하니까 a태그로 구역이 지정돼서 css 깨짐.
-> 앞으로도 navigate로 페이지 이동하면 좋을 듯
- 캐릭터들 px 크기가 달라서 통일해서 넣어놨음
- 더미 데이터로 뭐 하는건 아직 못해봄.
- CSS 최대한 px 안쓰고 해놨음.

### 구현해야 할 것
- 나머지 페이지들 (메인 화면 이후~)
- 로그인, 회원가입시 BE로 데이터 주고받는 로직(토큰 포함)


# 2025/01/27 변경사항
### 메인 페이지 구현 중
- 메인 페이지에서 싱글 플레이, 멀티 플레이, 랭킹 페이지로 이동할 수 있도록 구현중
- 하지만 생각보다 할 시간이 많이 나지 않아서 얼마 하지 못했음...

### 더미데이터 해보는 중
- src/assets/data에 dummy.json으로 json 형식으로 한 번 더미 데이터 만들어봤음
- 데이터가 필요한 곳에서 import 해서 사용해주면 됨
```javascript
import dummy from '../../assets/data/dummy.json';
const users = dummy.users;

const MainPage = () => {
  return (
    <div className="mainpage">
      <img
        src="../../src/assets/images/logo.png"
        alt="logo"
        className="logo-image"
      />
      
      <h1>{users[0].name}</h1>
  )
}
```

### 수정해야 하는 것
- 메인 페이지에서 다른 페이지로 이동할 때 Link가 아니라 navigate로 다시 변경해야함
- 설 연휴 내에 메인 페이지 작성해보도록 하겠음...


# 2025/01/28 변경사항
### 메인 페이지 구현
- 메인 페이지 우측 상단에 위치한 아이콘 추가
- 아이콘에 해당하는 라우터 지정
- 음량 조절 모달 창창 생성, 슬라이드로 음량 조절 가능능


### 수정해야 하는 것
- 메인 페이지 버튼 css 좀 더 수정해야 함(미완성)
- 아이콘 사이즈 뭔가 약간 이상한 것 같아서 수정 필요해보임...

# 2025/01/30 변경사항
### CSS 주의할 점
- button-container 라던가 이름이 gpt 돌리다보면 겹침.. 이거 조심해야함 다른 곳도 다바뀜 그래서 각 버튼마다 그 페이지의 고유의 css 라는 명칭을 붙여줄 것..(ex. profile-button-container)