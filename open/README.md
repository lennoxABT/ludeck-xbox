# What happens when you sign in

Ludeck's source code is not public. This part of it is, because you should not have to take my word for it.
The two files are the ones the program is built from.

- **[xbox_login.py](xbox_login.py)**: signing in. Microsoft's own page asks for your password; Ludeck only gets a pass that runs out
  and is renewed. It is kept on your computer, in the folder shown in the settings, encrypted by Windows so that only you can read it,
  and goes to Microsoft and Xbox only.
- **[xbox_direct.py](xbox_direct.py)**: every question Ludeck asks Xbox. All of them only read.

You can take the access back at any time: in Ludeck's settings, or [at Microsoft](https://account.live.com/consent/Manage).

---

# Was passiert, wenn du dich anmeldest

Ludecks Quellcode ist nicht öffentlich. Dieser Teil schon, denn hier sollst du mir nicht einfach glauben müssen.
Aus genau diesen beiden Dateien ist das Programm gebaut.

- **[xbox_login.py](xbox_login.py)**: die Anmeldung. Nach deinem Passwort fragt Microsofts eigene Seite. Ludeck bekommt nur einen Ausweis,
  der abläuft und erneuert wird. Er liegt auf deinem Rechner, in dem Ordner, der in den Einstellungen steht, von Windows so verschlüsselt,
  dass nur du ihn lesen kannst, und geht nur an Microsoft und Xbox.
- **[xbox_direct.py](xbox_direct.py)**: jede Frage, die Ludeck an Xbox stellt. Alle lesen nur.

Den Zugriff kannst du jederzeit zurücknehmen: in Ludecks Einstellungen oder [bei Microsoft](https://account.live.com/consent/Manage).
