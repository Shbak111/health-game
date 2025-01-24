import './StartPage.css';

const StartPage = () => {
    return (
        <div className="startpage">
            <img src="../../src/assets/images/startimage.png" alt="strongman" className="start-image" />
            <img src="../../src/assets/images/logo.png" alt="logo" className="logo-image"/>
            <button className="start-button">게임 시작</button>
        </div>
    );
}

export default StartPage;