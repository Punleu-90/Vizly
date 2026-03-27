import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from app.core.config import settings

def _send_email_via_gmail(to_email: str, subject: str, html_content: str):
    """
    Core function to handle the SMTP connection to Gmail.
    """
    # Grab credentials from your settings/env
    sender_email = getattr(settings, "GMAIL_ADDRESS", None)
    app_password = getattr(settings, "GMAIL_APP_PASSWORD", None)

    if not sender_email or not app_password:
        print("❌ GMAIL credentials missing in .env")
        return False

    # Build the email container
    msg = MIMEMultipart("alternative")
    msg["From"] = f"Vizly Security <{sender_email}>"
    msg["To"] = to_email
    msg["Subject"] = subject

    # Attach your HTML
    msg.attach(MIMEText(html_content, "html"))

    try:
        # Connect to Google's Server
        server = smtplib.SMTP("smtp.gmail.com", 587)
        server.starttls()  # Secure the connection
        server.login(sender_email, app_password) # Login using App Password
        server.send_message(msg)
        server.quit()
        return True
    except Exception as e:
        print(f"❌ FAILED TO SEND EMAIL: {e}")
        return False


def send_reset_email(email: str, token: str):
    """
    Sends a password reset link.
    """
    reset_link = f"http://localhost:5173/reset-password?token={token}"
    
    html_body = f"""
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
            <h2 style="color: #1f2937;">Password Reset Request</h2>
            <p style="color: #4b5563;">We received a request to reset the password for your Vizly account.</p>
            <div style="margin: 30px 0;">
                <a href="{reset_link}" style="background-color: #7c3aed; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
                    Reset Password
                </a>
            </div>
            <p style="color: #6b7280; font-size: 14px;">
                This link will expire in 15 minutes. <br />
                If you did not request a password reset, please ignore this email or contact support if you have concerns.
            </p>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
            <p style="color: #9ca3af; font-size: 12px;">Vizly AI Analytics • 2026</p>
        </div>
    """
    
    success = _send_email_via_gmail(email, "Reset your Vizly password", html_body)
    if success:
        print(f"🔑 Reset email sent to {email}")


def send_verification_email(email: str, token: str):
    """
    Sends an account verification link.
    """
    verify_link = f"http://localhost:5173/verify-email?token={token}"
    
    html_body = f"""
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; border: 1px solid #eee; padding: 20px; border-radius: 10px;">
            <h2 style="color: #1f2937;">Welcome to Vizly!</h2>
            <p style="color: #4b5563;">Please click the link below to verify your account:</p>
            <div style="margin: 30px 0;">
                <a href="{verify_link}" style="background-color: #3B82F6; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">
                    Verify Email
                </a>
            </div>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
            <p style="color: #9ca3af; font-size: 12px;">Vizly AI Analytics • 2026</p>
        </div>
    """
    
    success = _send_email_via_gmail(email, "Verify your Vizly account", html_body)
    if success:
        print(f"✅ Verification email sent to {email}")