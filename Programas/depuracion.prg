***                                    Depuración                                    ***
***                      Propósito: Limpiar las tablas del sistema                   ***
***                            Creación : 26/MAR/2007                                ***
*SET DEFAULT TO \Apliocon\Proyecto\
Dep_resp=MESSAGEBOX("Desea limpiar todos los datos del sistema",1+32+0,"Advertencia")
IF Dep_resp=1 THEN 
	CLOSE TABLES ALL 
	SET SAFETY OFF 
	SET TALK OFF 
	SET BELL OFF 
	SET EXCLUSIVE ON 

	*WAIT WINDOW [Limpiando datos de: Listado de ANTIBIOTICOS] NOWAIT 
	*USE Antibiot 
	*ZAP 
    *WAIT WINDOW [Limpiando datos de: Listado de BACTERIAS] NOWAIT 
	*USE Bacteria 
	*ZAP 
	*WAIT WINDOW [Limpiando datos de: Listado de PARASITOS] NOWAIT 
	*USE Cant_par 
	*ZAP 
	WAIT WINDOW [Limpiando datos de: CORRELATIVOS] NOWAIT 
	USE Correlativo 
	ZAP
	*INSERT INTO Correlativo(Cod_paciente,Cod_heces,Cod_hemo,Cod_quimica,Cod_orina,Cod_diverso,Codigo_medico,Codigo_pru,Cod_batelo,Cod_cabeza,Cod_flagelo,Cod_usuario,Cod_antibi,Cod_bacter,Indicador,Cod_cultivo,Cod_examen) values(1,1,1,1,1,1,1,8023,1,19,1,5,5,5,5,3,7) 
	WAIT WINDOW [Limpiando datos de: Informacion del LABORATORIO] NOWAIT 
	USE Datos_labo
	ZAP 
	WAIT WINDOW [Limpiando datos de: DETALLES] NOWAIT 
	USE Detalle
	ZAP 
	WAIT WINDOW [Limpiando datos de: EXAM. DIVERSOS] NOWAIT 
	USE Diversos 
	ZAP 
	*WAIT WINDOW [Limpiando datos de: EXAMENES] NOWAIT 
	*USE Examenes 
	*ZAP 
	WAIT WINDOW [Limpiando datos de: EXAM. HECES] NOWAIT 
	USE Heces_enca 
	ZAP 
	WAIT WINDOW [Limpiando datos de: EXAM. HEMATOLOGIA] NOWAIT 
	USE Hematologia
	ZAP 
	WAIT WINDOW [Limpiando datos de: Informacion de MEDICOS] NOWAIT 
	USE Medico
	ZAP 
	WAIT WINDOW [Limpiando datos de: EXAM. ORINA] NOWAIT 
	USE Orina_fis
	ZAP 
	WAIT WINDOW [Limpiando datos de: Informacion de PACIENTES] NOWAIT 
	USE Paciente
	ZAP 
	*WAIT WINDOW [Limpiando datos de: EXAM. PRUEBAS] NOWAIT 
	*USE Prue_qui 
	*ZAP 
	WAIT WINDOW [Limpiando datos de: EXAM. QUIMICA] NOWAIT 
	USE Quimejor 
	ZAP 
	WAIT WINDOW [Limpiando datos de: EXAM. QUIMICAS] NOWAIT 
	USE Quimica 
	ZAP 
	*WAIT WINDOW [Limpiando datos de: USUARIOS] NOWAIT 
	*USE Usuario 
	*ZAP 

	SET EXCLUSIVE OFF 
	WAIT WINDOW 'Proceso Terminado.' NOWAIT 
	MESSAGEBOX([La base de datos esta en blanco],0+64+0,[SACIPELAC])
ENDIF 