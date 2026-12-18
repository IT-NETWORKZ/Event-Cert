import { useState, useRef, useEffect } from "react";
import "./Navbar.css";
import { useNavigate, useLocation } from "react-router-dom";
import { logout } from "../../../api/authService"; // Adjust import path to your authService file as needed
import { getAdminProfile, toImageUrl } from "../../../api/adminService"; // adjust path if needed

import {
    FaBars,
    FaUserCircle,
    FaUser,
    FaLock,
    FaSignOutAlt
} from "react-icons/fa";

// finds the profile image field whatever it is called (profileImage, profileImagePath, photo ...)
const pickImage = (profile) => {
    if (!profile || typeof profile !== "object") return null;
    const key = Object.keys(profile).find(
        (k) => /(image|photo|picture|avatar)/i.test(k) && typeof profile[k] === "string" && profile[k].trim()
    );
    return key ? profile[key] : null;
};

function Navbar({
    collapsed,
    setCollapsed,
    toggled,
    setToggled
}) {
    const [showMenu, setShowMenu] = useState(false);
    const [profile, setProfile] = useState({ name: "", src: "" });
    const [imgFailed, setImgFailed] = useState(false);

    const menuRef = useRef(null);
    const navigate = useNavigate();
    const location = useLocation();

    useEffect(() => {
        function handleClickOutside(e) {
            if (
                menuRef.current &&
                !menuRef.current.contains(e.target)
            ) {
                setShowMenu(false);
            }
        }

        document.addEventListener("mousedown", handleClickOutside);

        return () => {
            document.removeEventListener(
                "mousedown",
                handleClickOutside
            );
        };
    }, []);

    // load the profile image + name. Runs on page change and when the profile page
    // fires window.dispatchEvent(new Event("profile-updated")) after saving.
    useEffect(() => {
        let cancelled = false;

        const loadProfile = async () => {
            try {
                const data = await getAdminProfile();
                if (cancelled) return;
                const p = data?.profile ?? data?.data ?? data ?? {};
                if (import.meta.env?.DEV) console.debug("[admin navbar] profile response:", data);

                const raw = pickImage(p);
                setImgFailed(false);
                setProfile({
                    name: p.fullName || p.name || p.organizationName || "",
                    src: raw ? `${toImageUrl(raw)}${String(raw).includes("?") ? "&" : "?"}v=${Date.now()}` : "",
                });
            } catch (err) {
                console.error("Profile load error:", err);
            }
        };

        loadProfile();
        window.addEventListener("profile-updated", loadProfile);
        return () => {
            cancelled = true;
            window.removeEventListener("profile-updated", loadProfile);
        };
    }, [location.pathname]);

    const handleResetPassword = () => {
        setShowMenu(false);
        navigate("/admin/resetPassword");
    };

    const handleProfile = () => {
        setShowMenu(false);
        navigate("/admin/profile");
    };

    const handleLogout = async () => {
        setShowMenu(false);
        try {
            await logout(); // Calls API and clears tokens/user data
        } catch (err) {
            console.error("Logout error:", err);
        } finally {
            navigate("/cpanel", { replace: true }); // Redirect to CPanel login page
        }
    };

    return (
        <div className="admin-navbar">
            {/* Left Section */}
            <div className="navbar-left">
                <button
                    type="button"
                    className="menu-btn"
                    onClick={() => {
                        if (window.innerWidth <= 768) {
                            setToggled(!toggled);
                        } else {
                            setCollapsed(!collapsed);
                        }
                    }}
                    aria-label="Toggle sidebar"
                >
                    <FaBars />
                </button>
            </div>

            {/* Profile Section */}
            <div
                className="navbar-profile"
                ref={menuRef}
            >
                <button
                    type="button"
                    className="profile-trigger"
                    onClick={() => setShowMenu((prev) => !prev)}
                    aria-expanded={showMenu}
                    aria-haspopup="true"
                >
                    <span>Hello, {profile.name || "User"}!</span>

                    {profile.src && !imgFailed ? (
                        <img
                            src={profile.src}
                            alt="Profile"
                            className="profile-avatar"
                            onError={() => setImgFailed(true)}
                        />
                    ) : (
                        <FaUserCircle className="user-icon" />
                    )}
                </button>

                {showMenu && (
                    <div className="profile-dropdown">
                        <button
                            type="button"
                            onClick={handleProfile}
                        >
                            <FaUser />
                            <span>My Profile</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleResetPassword}
                        >
                            <FaLock />
                            <span>Reset Password</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleLogout}
                        >
                            <FaSignOutAlt />
                            <span>Logout</span>
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}

export default Navbar;