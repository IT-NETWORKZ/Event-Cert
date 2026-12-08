
import React from "react";
import "./Sidebar.css";
import logo from "../../../assets/img/logo_EventCert.png";
import { FaCloudUploadAlt } from "react-icons/fa";

import {
  ProSidebarProvider,
  Sidebar,
  Menu,
  MenuItem,
  SubMenu,
} from "react-pro-sidebar";

import {
  FaThLarge,
  FaCreditCard,
  FaUserCircle,
  FaCalendarPlus,
  FaImages,
  FaCertificate,
  FaUserPlus,
  FaRegCalendarAlt,
} from "react-icons/fa";

import { NavLink, useLocation } from "react-router-dom";

const SidebarComponent = ({ collapsed, toggled, setToggled }) => {
  const location = useLocation();

  const isActive = (path) => location.pathname === path;

  return (
    <ProSidebarProvider>
      {toggled && (
        <div
          className="sidebar-overlay"
          onClick={() => setToggled(false)}
        />
      )}

      <Sidebar
        collapsed={collapsed}
        toggled={toggled}
        breakPoint="md"
        onBackdropClick={() => setToggled(false)}
        backgroundColor="transparent"
        className="custom-sidebar"
      >
        <div className="sidebar-header">
          {(!collapsed || toggled) && (
            <div className="sidebar-logo">
              <img src={logo} alt="EventCert Logo" />
            </div>
          )}

          {toggled && (
            <button
              className="sidebar-close-btn"
              onClick={() => setToggled(false)}
              aria-label="Close Menu"
              title="Close Sidebar"
            />
          )}
        </div>

        <Menu className="sidebar-menu">

          <MenuItem
            title="Dashboard"
            icon={<FaThLarge />}
            component={<NavLink to="/admin/dashboard" />}
            className={
              isActive("/admin/dashboard") || isActive("/admin")
                ? "active-item"
                : ""
            }
          >
            Dashboard
          </MenuItem>

          <MenuItem
            title="Subscription Plans"
            icon={<FaCreditCard />}
            component={<NavLink to="/admin/subscriptionplan" />}
            className={
              isActive("/admin/subscriptionplan") ? "active-item" : ""
            }
          >
            Subscription
          </MenuItem>

          <MenuItem
            title="My Profile"
            icon={<FaUserCircle />}
            component={<NavLink to="/admin/profile" />}
            className={
              isActive("/admin/profile") ? "active-item" : ""
            }
          >
            Profile
          </MenuItem>

          <SubMenu
            title="Add Event"
            label="Add Event"
            icon={<FaCalendarPlus />}
            defaultOpen={
              isActive("/admin/addevent") ||
              isActive("/admin/upload-event-images")
            }
          >
            <MenuItem
              title="Create New Event"
              icon={<FaRegCalendarAlt />}
              component={<NavLink to="/admin/addevent" />}
              className={
                isActive("/admin/addevent") ? "active-item" : ""
              }
            >
              Create New Event
            </MenuItem>

            <MenuItem
              title="Upload Event Images"
              icon={<FaImages />}
              component={<NavLink to="/admin/upload-event-images" />}
              className={
                isActive("/admin/upload-event-images")
                  ? "active-item"
                  : ""
              }
            >
              Upload Event Images
            </MenuItem>
          </SubMenu>

          <MenuItem
            title="Smart Hub - Certificate Designs"
            icon={<FaCertificate />}
            component={<NavLink to="/admin/customplus" />}
            className={
              isActive("/admin/customplus") ? "active-item" : ""
            }
          >
            Smart Hub
          </MenuItem>

           <MenuItem
            title="Smart Hub - Certificate Designs"
            icon={<FaCloudUploadAlt  />}
            component={<NavLink to="/admin/upload-share" />}
            className={
              isActive("/admin/upload-share") ? "active-item" : ""
            }
          >
            Upload & Share
          </MenuItem>

          <MenuItem
            title="Add Participants"
            icon={<FaUserPlus />}
            component={<NavLink to="/admin/add-participants" />}
            className={
              isActive("/admin/add-participants") ? "active-item" : ""
            }
          >
            Add Participants
          </MenuItem>

        </Menu>
      </Sidebar>
    </ProSidebarProvider>
  );
};

export default SidebarComponent;
