using System;
using System.Diagnostics;
using System.Net;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Web.Script.Serialization;
using System.Windows;

partial class PokerApp {
    TableHost camera;
    readonly CameraLink link = new CameraLink();

    void OpenPanel(string route) {
        if (tableError) return;
        try {
            if (local == null) local = new TableHost(this, IPAddress.Loopback);
            Process.Start(local.Url.Replace("/#", route + "#"));
        } catch (Exception e) { MessageBox.Show(e.Message); }
    }

    internal string Pairing(string route, string body, TableHost sender) {
        if (sender == local) {
            if (route == "/pair" && body == null)
                return json.Serialize(new { camera = camera == null ? null : camera.Url,
                    control = phone == null ? null : phone.Url });
            if (route == "/signal" && camera != null) return link.Exchange(false, body);
        }
        if (sender == camera && route == "/signal") return link.Exchange(true, body);
        return "{}";
    }
}

// One outstanding WebRTC offer. Only the PC can replace it.
class CameraLink {
    public class Description {
        public string id { get; set; }
        public string sdp { get; set; }
    }
    readonly JavaScriptSerializer serializer = new JavaScriptSerializer();
    Description offer, answer;

    public void Clear() { offer = answer = null; }

    public string Exchange(bool fromPhone, string body) {
        if (body == null) return serializer.Serialize((fromPhone ? offer : answer) ?? new Description());
        var message = serializer.Deserialize<Description>(body);
        if (message == null || String.IsNullOrEmpty(message.id) || message.id.Length > 80 ||
            String.IsNullOrEmpty(message.sdp) || message.sdp.Length > 65000) return "{}";
        if (fromPhone) {
            if (offer == null || message.id != offer.id || answer != null) return "{}";
            answer = message;
        } else {
            offer = message;
            answer = null;
        }
        return "{\"ok\":true}";
    }

    public static X509Certificate2 Certificate(IPAddress ip) {
        using (var rsa = new RSACryptoServiceProvider(2048)) {
            rsa.PersistKeyInCsp = false;
            var request = new CertificateRequest("CN=" + ip, rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
            var names = new SubjectAlternativeNameBuilder();
            names.AddIpAddress(ip);
            request.CertificateExtensions.Add(names.Build());
            request.CertificateExtensions.Add(new X509BasicConstraintsExtension(false, false, 0, true));
            var now = DateTimeOffset.UtcNow;
            using (var cert = request.CreateSelfSigned(now.AddMinutes(-5), now.AddDays(7))) {
                return new X509Certificate2(cert.Export(X509ContentType.Pfx));
            }
        }
    }
}
