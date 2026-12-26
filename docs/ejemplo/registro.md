# Corrida 20261226-104724

Hoy: 2027-03-22

Aviso:

````
el miércoles llueve de 18 a 21. A Inés Espinillo ya la acomodé yo, y el jueves no ofrezcas nada que hay un evento
````

## Paso 1: turnos_del_dia

Datos:

````json
{
  "fecha": "2027-03-24"
}
````

Respuesta:

````
{
  "fecha": "2027-03-24",
  "dia": "miércoles",
  "turnos": [
    {
      "id": "T0453",
      "cancha": 4,
      "desde": "11:00",
      "hasta": "12:00",
      "tipo": "del_dia",
      "titular": "Ramiro Tero"
    },
    {
      "id": "T0454",
      "cancha": 2,
      "desde": "13:00",
      "hasta": "14:00",
      "tipo": "del_dia",
      "titular": "Abril Benteveo"
    },
    {
      "id": "T0455",
      "cancha": 3,
      "desde": "14:30",
      "hasta": "16:00",
      "tipo": "del_dia",
      "titular": "Oliverio Jilguero"
    },
    {
      "id": "T0456",
      "cancha": 1,
      "desde": "15:00",
      "hasta": "16:00",
      "tipo": "del_dia",
      "titular": "Emma Tala"
    },
    {
      "id": "T0457",
      "cancha": 1,
      "desde": "16:00",
      "hasta": "17:00",
      "tipo": "del_dia",
      "titular": "Tania Aromo"
    },
    {
      "id": "T0458",
      "cancha": 3,
      "desde": "16:00",
      "hasta": "17:00",
      "tipo": "del_dia",
      "titular": "Valentín Tacuara"
    },
    {
      "id": "T0459",
      "cancha": 2,
      "desde": "17:00",
      "hasta": "18:00",
      "tipo": "del_dia",
      "titular": "Manuel Chingolo"
    },
    {
      "id": "T0460",
      "cancha": 3,
      "desde": "17:00",
      "hasta": "18:30",
      "tipo": "del_dia",
      "titular": "Walter Lapacho"
    },
    {
      "id": "T0461",
      "cancha": 4,
      "desde": "17:00",
      "hasta": "18:00",
      "tipo": "clase_particular",
      "titular": "Profe Pehuén con Ciro Ombú"
    },
    {
      "id": "T0462",
      "cancha": 1,
      "desde": "18:00",
      "hasta": "19:30",
      "tipo": "clase_grupal",
      "titular": "Profe Pehuén, grupo de adultos"
    },
    {
      "id": "T0463",
      "cancha": 4,
      "desde": "18:00",
      "hasta": "19:00",
      "tipo": "del_dia",
      "titular": "Joel Benteveo"
    },
    {
      "id": "T0464",
      "cancha": 3,
      "desde": "18:30",
      "hasta": "19:30",
      "tipo": "del_dia",
      "titular": "Zenón Ombú"
    },
    {
      "id": "T0465",
      "cancha": 2,
      "desde": "19:00",
      "hasta": "20:00",
      "tipo": "fijo",
      "titular": "Xiomara Timbó"
    },
    {
      "id": "T0466",
      "cancha": 4,
      "desde": "19:30",
      "hasta": "21:00",
      "tipo": "del_dia",
      "titular": "Manuel Chingolo"
    },
    {
      "id": "T0467",
      "cancha": 3,
      "desde": "20:00",
      "hasta": "21:30",
      "tipo": "fijo",
      "titular": "Inés Espinillo"
    },
    {
      "id": "T0468",
      "cancha": 1,
      "desde": "21:00",
      "hasta": "22:00",
      "tipo": "del_dia",
      "titular": "Teo Cardenal"
    },
    {
      "id": "T0469",
      "cancha": 4,
      "desde": "21:00",
      "hasta": "22:30",
      "tipo": "fijo",
      "titular": "Ambar Chingolo"
    },
    {
      "id": "T0470",
      "cancha": 3,
      "desde": "21:30",
      "hasta": "23:00",
      "tipo": "del_dia",
      "titular": "Franco Sauce"
    }
  ]
}
````

## Paso 2: calcular_reprogramacion

Datos:

````json
{
  "lluvias": [
    {
      "fecha": "2027-03-24",
      "desde": "18:00",
      "hasta": "21:00"
    }
  ],
  "diasSinOferta": [
    "2027-03-25"
  ],
  "yaResueltos": [
    "T0467"
  ]
}
````

Respuesta:

````
{
  "casos": [
    {
      "caso": "T0460",
      "tipo": "del_dia",
      "titular": "Walter Lapacho",
      "estado": "reubicado",
      "suspendido": {
        "fecha": "miércoles 24/3",
        "desde": "17:00",
        "hasta": "18:30",
        "canchas": [
          3
        ]
      },
      "nuevo": {
        "fecha": "viernes 26/3",
        "desde": "15:30",
        "hasta": "17:00",
        "canchas": [
          1
        ]
      }
    },
    {
      "caso": "T0462",
      "tipo": "clase_grupal",
      "titular": "Profe Pehuén, grupo de adultos",
      "estado": "reubicado",
      "suspendido": {
        "fecha": "miércoles 24/3",
        "desde": "18:00",
        "hasta": "19:30",
        "canchas": [
          1
        ]
      },
      "nuevo": {
        "fecha": "sábado 27/3",
        "desde": "18:00",
        "hasta": "19:30",
        "canchas": [
          1
        ]
      }
    },
    {
      "caso": "T0463",
      "tipo": "del_dia",
      "titular": "Joel Benteveo",
      "estado": "reubicado",
      "suspendido": {
        "fecha": "miércoles 24/3",
        "desde": "18:00",
        "hasta": "19:00",
        "canchas": [
          4
        ]
      },
      "nuevo": {
        "fecha": "sábado 27/3",
        "desde": "18:00",
        "hasta": "19:00",
        "canchas": [
          4
        ]
      }
    },
    {
      "caso": "T0464",
      "tipo": "del_dia",
      "titular": "Zenón Ombú",
      "estado": "reubicado",
      "suspendido": {
        "fecha": "miércoles 24/3",
        "desde": "18:30",
        "hasta": "19:30",
        "canchas": [
          3
        ]
      },
      "nuevo": {
        "fecha": "sábado 27/3",
        "desde": "18:30",
        "hasta": "19:30",
        "canchas": [
          3
        ]
      }
    },
    {
      "caso": "T0465",
      "tipo": "fijo",
      "titular": "Xiomara Timbó",
      "estado": "reubicado",
      "suspendido": {
        "fecha": "miércoles 24/3",
        "desde": "19:00",
        "hasta": "20:00",
        "canchas": [
          2
        ]
      },
      "nuevo": {
        "fecha": "viernes 26/3",
        "desde": "19:30",
        "hasta": "20:30",
        "canchas": [
          1
        ]
      }
    },
    {
      "caso": "T0466",
      "tipo": "del_dia",
      "titular": "Manuel Chingolo",
      "estado": "reubicado",
      "suspendido": {
        "fecha": "miércoles 24/3",
        "desde": "19:30",
        "hasta": "21:00",
        "canchas": [
          4
        ]
      },
      "nuevo": {
        "fecha": "sábado 27/3",
        "desde": "18:30",
        "hasta": "20:00",
        "canchas": [
          2
        ]
      }
    },
    {
      "caso": "T0467",
      "tipo": "fijo",
      "titular": "Inés Espinillo",
      "estado": "ya_resuelto",
      "suspendido": {
        "fecha": "miércoles 24/3",
        "desde": "20:00",
        "hasta": "21:30",
        "canchas": [
          3
        ]
      }
    },
    {
      "caso": "T0468",
      "tipo": "del_dia",
      "titular": "Teo Cardenal",
      "estado": "reubicado",
      "suspendido": {
        "fecha": "miércoles 24/3",
        "desde": "21:00",
        "hasta": "22:00",
        "canchas": [
          1
        ]
      },
      "nuevo": {
        "fecha": "sábado 27/3",
        "desde": "19:00",
        "hasta": "20:00",
        "canchas": [
          4
        ]
      }
    },
    {
      "caso": "T0469",
      "tipo": "fijo",
      "titular": "Ambar Chingolo",
      "estado": "reubicado",
      "suspendido": {
        "fecha": "miércoles 24/3",
        "desde": "21:00",
        "hasta": "22:30",
        "canchas": [
          4
        ]
      },
      "nuevo": {
        "fecha": "viernes 26/3",
        "desde": "21:30",
        "hasta": "23:00",
        "canchas": [
          3
        ]
      }
    },
    {
      "caso": "T0470",
      "tipo": "del_dia",
      "titular": "Franco Sauce",
      "estado": "reubicado",
      "suspendido": {
        "fecha": "miércoles 24/3",
        "desde": "21:30",
        "hasta": "23:00",
        "canchas": [
          3
        ]
      },
      "nuevo": {
        "fecha": "domingo 28/3",
        "desde": "18:30",
        "hasta": "20:00",
        "canchas": [
          1
        ]
      }
    }
  ]
}
````

## Paso 3: presentar_propuesta

Datos:

````json
{
  "mensajes": [
    {
      "caso": "T0460",
      "texto": "Hola, Walter Lapacho. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al viernes 26/3 a las 15:30 en la cancha 1; ¿te sirve?"
    },
    {
      "caso": "T0462",
      "texto": "Hola, Profe Pehuén y grupo de adultos. Por la lluvia se suspende la clase del miércoles 24/3. Les proponemos pasarla al sábado 27/3 a las 18:00 en la cancha 1; ¿les sirve?"
    },
    {
      "caso": "T0463",
      "texto": "Hola, Joel Benteveo. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al sábado 27/3 a las 18:00 en la cancha 4; ¿te sirve?"
    },
    {
      "caso": "T0464",
      "texto": "Hola, Zenón Ombú. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al sábado 27/3 a las 18:30 en la cancha 3; ¿te sirve?"
    },
    {
      "caso": "T0465",
      "texto": "Hola, Xiomara Timbó. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al viernes 26/3 a las 19:30 en la cancha 1; ¿te sirve?"
    },
    {
      "caso": "T0466",
      "texto": "Hola, Manuel Chingolo. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al sábado 27/3 a las 18:30 en la cancha 2; ¿te sirve?"
    },
    {
      "caso": "T0468",
      "texto": "Hola, Teo Cardenal. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al sábado 27/3 a las 19:00 en la cancha 4; ¿te sirve?"
    },
    {
      "caso": "T0469",
      "texto": "Hola, Ambar Chingolo. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al viernes 26/3 a las 21:30 en la cancha 3; ¿te sirve?"
    },
    {
      "caso": "T0470",
      "texto": "Hola, Franco Sauce. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al domingo 28/3 a las 18:30 en la cancha 1; ¿te sirve?"
    }
  ]
}
````

Respuesta:

````
Está listo. La revisa la persona.
````

## Resultado

````
Entendí: llueve el miércoles 24/3 de 18:00 a 21:00, más 2 horas de secado.
No se ofrece nada el jueves 25/3.
Afectados: 10. Con lugar nuevo: 9. Sin lugar: 0. Ya resueltos por vos: 1.

1. Walter Lapacho (turno suelto, T0460)
   Era:   miércoles 24/3, 17:00 a 18:30, cancha 3
   Nuevo: viernes 26/3, 15:30 a 17:00, cancha 1
   Aviso: Hola, Walter Lapacho. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al viernes 26/3 a las 15:30 en la cancha 1; ¿te sirve?

2. Profe Pehuén, grupo de adultos (clase grupal, T0462)
   Era:   miércoles 24/3, 18:00 a 19:30, cancha 1
   Nuevo: sábado 27/3, 18:00 a 19:30, cancha 1
   Aviso: Hola, Profe Pehuén y grupo de adultos. Por la lluvia se suspende la clase del miércoles 24/3. Les proponemos pasarla al sábado 27/3 a las 18:00 en la cancha 1; ¿les sirve?

3. Joel Benteveo (turno suelto, T0463)
   Era:   miércoles 24/3, 18:00 a 19:00, cancha 4
   Nuevo: sábado 27/3, 18:00 a 19:00, cancha 4
   Aviso: Hola, Joel Benteveo. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al sábado 27/3 a las 18:00 en la cancha 4; ¿te sirve?

4. Zenón Ombú (turno suelto, T0464)
   Era:   miércoles 24/3, 18:30 a 19:30, cancha 3
   Nuevo: sábado 27/3, 18:30 a 19:30, cancha 3
   Aviso: Hola, Zenón Ombú. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al sábado 27/3 a las 18:30 en la cancha 3; ¿te sirve?

5. Xiomara Timbó (turno fijo, T0465)
   Era:   miércoles 24/3, 19:00 a 20:00, cancha 2
   Nuevo: viernes 26/3, 19:30 a 20:30, cancha 1
   Aviso: Hola, Xiomara Timbó. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al viernes 26/3 a las 19:30 en la cancha 1; ¿te sirve?

6. Manuel Chingolo (turno suelto, T0466)
   Era:   miércoles 24/3, 19:30 a 21:00, cancha 4
   Nuevo: sábado 27/3, 18:30 a 20:00, cancha 2
   Aviso: Hola, Manuel Chingolo. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al sábado 27/3 a las 18:30 en la cancha 2; ¿te sirve?

7. Inés Espinillo (turno fijo, T0467)
   Era:   miércoles 24/3, 20:00 a 21:30, cancha 3
   Ya resuelto por vos: no se le avisa.

8. Teo Cardenal (turno suelto, T0468)
   Era:   miércoles 24/3, 21:00 a 22:00, cancha 1
   Nuevo: sábado 27/3, 19:00 a 20:00, cancha 4
   Aviso: Hola, Teo Cardenal. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al sábado 27/3 a las 19:00 en la cancha 4; ¿te sirve?

9. Ambar Chingolo (turno fijo, T0469)
   Era:   miércoles 24/3, 21:00 a 22:30, cancha 4
   Nuevo: viernes 26/3, 21:30 a 23:00, cancha 3
   Aviso: Hola, Ambar Chingolo. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al viernes 26/3 a las 21:30 en la cancha 3; ¿te sirve?

10. Franco Sauce (turno suelto, T0470)
   Era:   miércoles 24/3, 21:30 a 23:00, cancha 3
   Nuevo: domingo 28/3, 18:30 a 20:00, cancha 1
   Aviso: Hola, Franco Sauce. Por la lluvia se suspende tu turno del miércoles 24/3. Te proponemos pasarlo al domingo 28/3 a las 18:30 en la cancha 1; ¿te sirve?
````

Modelo claude-sonnet-5-6, 11.3 s, 23138 tokens de entrada y 1472 de salida.

## Decisión

Aprobados: T0460, T0462, T0464.
