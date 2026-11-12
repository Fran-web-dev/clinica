							***Sacipelac - UFG***
						***Actualizacion de Sistema***
* Funcion: Trasladar informacion de prototipo de sistema anterior a sistema finalizado *
* Fecha:   25/MAR/2007, Joel Tobar													   *
* 																					   *
* Nota:    La carpeta del sistema prototipo anterior debe tener el nombre del lugar y  *
*          fecha que se hace el respaldo                                               *

Res_traslado=MESSAGEBOX([AVISO. Nadie debe estar consultando información cuando ;
se ejecute este proceso],1+32+0,[SACIPELAC])
LOCAL vaño,vmes,vdia,vcodigoe,vcodigop,vcodigom,dato1,dato2,dato3,dato4,dato5,dato6,;
dato7,dato8,dato9,dato10,dato11,dato12,dato13,dato14,dato15,dato16,dato17,dato18,dato19,;
dato20,dato21,J
IF Res_traslado=1 THEN 
	CLOSE TABLES ALL
	DirectActual  =ALLTRIM(SYS(5))+[\Apliocon\Proyecto\]
	DirectAnterior=ALLTRIM(SYS(5))+[\MariaAux_26072007\Proyecto\]
	*DirectAnterior=ALLTRIM(SYS(5))+[\AplioconCopias2Minero\Proyecto\]
	*DirectAnterior=ALLTRIM(SYS(5))+[\Minero_15052007\Proyecto\]
	*DirectAnterior=ALLTRIM(SYS(5))+[\Shaday_15052007\Proyecto\]
	*DirectAnterior=ALLTRIM(SYS(5))+[\Patronato_16072007\Proyecto\]
	WAIT WINDOW [Generando informacion de directorio anterior...] NOWAIT 
	
	SET DEFAULT TO &DirectAnterior
	
	USE Antibiot    IN 0 ALIAS Antibiot
	*USE Bacteria    IN 0 ALIAS Bacteria
	*USE Cant_par    IN 0 ALIAS Cant_par
	USE Correlativo IN 0 ALIAS Correlativo
	USE Datos_labo  IN 0 ALIAS Datos_labo
	*USE Detalle     IN 0 ALIAS Detalle
	USE Diversos    IN 0 ALIAS Diversos
	*USE Examenes    IN 0 ALIAS Examenes
	USE Heces_enca  IN 0 ALIAS Heces_enca
	USE Hematologia IN 0 ALIAS Hematologia
	USE Medico      IN 0 ALIAS Medico
	USE Orina_fis   IN 0 ALIAS Orina_fis
	USE Paciente    IN 0 ALIAS Paciente 
	*USE Prue_qui    IN 0 ALIAS Prue_qui
	*USE Quimejor    IN 0 ALIAS Quimejor
	USE Quimica     IN 0 ALIAS Quimica
	USE Usuario     IN 0 ALIAS Usuario
	*USE Esta_exa    IN 0 ALIAS Esta_exa
	*USE Esta_med    IN 0 ALIAS Esta_med
	*USE Esta_pac    IN 0 ALIAS Esta_pac
	USE Tipo_cul    IN 0 ALIAS Tipo_cul
		
	SET DEFAULT TO &DirectActual
	
	USE Antibiot    IN 0 ALIAS Nvo_Antibiot
	*USE Bacteria    IN 0 ALIAS Nvo_Bacteria
	*USE Cant_par    IN 0 ALIAS Nvo_Cant_par
	USE Correlativo IN 0 ALIAS Nvo_Correlativo
	USE Datos_labo  IN 0 ALIAS Nvo_Datos_labo
	*USE Detalle     IN 0 ALIAS Nvo_Detalle
	USE Diversos    IN 0 ALIAS Nvo_Diversos
	*USE Examenes    IN 0 ALIAS Nvo_Examenes
	USE Heces_enca  IN 0 ALIAS Nvo_Heces_enca
	USE Hematologia IN 0 ALIAS Nvo_Hematologia
	USE Medico      IN 0 ALIAS Nvo_Medico
	USE Orina_fis   IN 0 ALIAS Nvo_Orina_fis
	USE Paciente    IN 0 ALIAS Nvo_Paciente 
	*USE Prue_qui    IN 0 ALIAS Nvo_Prue_qui
	*USE Quimejor    IN 0 ALIAS Nvo_Quimejor
	USE Quimica     IN 0 ALIAS Nvo_Quimica
	USE Usuario     IN 0 ALIAS Nvo_Usuario
	USE Esta_exa    IN 0 ALIAS Nvo_Esta_exa
	USE Esta_med    IN 0 ALIAS Nvo_Esta_med
	USE Esta_pac    IN 0 ALIAS Nvo_Esta_pac
	USE Tipo_cul    IN 0 ALIAS Nvo_Tipo_cul
	USE Repetido    IN 0 ALIAS Nvo_Repetido
	
	SET DEFAULT TO &DirectAnterior
	
	WAIT WINDOW [Traslado de información de tabla: Antibiot] NOWAIT 
	SELECT Nvo_Antibiot
	APPEND FROM Antibiot FIELDS cod_antibi,nombre,nom_abrevi
	
	*WAIT WINDOW [Traslado de información de tabla: Bacteria] NOWAIT 
	*SELECT Nvo_Bacteria
	*APPEND FROM Bacteria
	
	*WAIT WINDOW [Traslado de información de tabla: Cant_par] NOWAIT 
	*SELECT Nvo_Cant_par
	*APPEND FROM Cant_par
	
	WAIT WINDOW [Traslado de información de tabla: Correlativo] NOWAIT 
	SELECT Nvo_Correlativo
	APPEND FROM Correlativo
	*INSERT INTO Nvo_Correlativo(Cod_batelo,Cod_cabeza,Cod_flagelo,Cod_usuario,;
	Cod_antibi,Cod_bacter,Indicador,Cod_cultivo,Cod_examen) values(1,19,1,5,5,5,5,3,7) 
	
	WAIT WINDOW [Traslado de información de tabla: Datos del Laboratorio] NOWAIT 
	SELECT Nvo_Datos_labo
	APPEND FROM Datos_labo
	
	*WAIT WINDOW [Traslado de información de tabla: Detalle de Quimica] NOWAIT 
	*SELECT Nvo_Detalle
	*APPEND FROM Detalle
	
	WAIT WINDOW [Traslado de información de tabla: Examenes Diversos] NOWAIT 
	SELECT Diversos
	GO TOP
	*Numero=1
	DO WHILE !EOF()
		v_cod_p=(Diversos.Cod_paciente)
		v_cod_d=(Diversos.Cod_diverso)
		*v_cod_m=(Diversos.Codigo_medico)
		v_exa_r=ALLTRIM(Diversos.Exa_realizado)
		v_muest=ALLTRIM(Diversos.Muestra)
		v_fecha=(Diversos.Fecha_examen)
		*v_obser=ALLTRIM(Diversos.Observacion)
		v_obser1=ALLTRIM(Diversos.Observacion1)
		v_obser2=ALLTRIM(Diversos.Observacion2)
		v_obser3=ALLTRIM(Diversos.Observacion3)
		v_obser4=ALLTRIM(Diversos.Observacion4)
		vaño=ALLTRIM(STR(YEAR(v_fecha)))
		vmes=ALLTRIM(STR(MONTH(v_fecha)))
		vdia=ALLTRIM(STR(DAY(v_fecha)))
		vcodigoe=4
		vcodigop=ALLTRIM(STR(v_cod_p))
		*vcodigom=v_cod_m
		dato4=vaño+vmes+vcodigop+STR(vcodigoe)
		dato6=vaño+vmes++vdia+STR(vcodigoe)
		SELECT Nvo_Diversos
		APPEND BLANK
		REPLACE Cod_paciente  WITH v_cod_p
		REPLACE Cod_diverso   WITH v_cod_d
		REPLACE Exa_realizado WITH v_exa_r
		REPLACE Muestra       WITH v_muest
		REPLACE Fecha_examen  WITH v_fecha
		REPLACE Observacion1  WITH v_obser1
		REPLACE Observacion2  WITH v_obser2
		REPLACE Observacion3  WITH v_obser3
		REPLACE Observacion4  WITH v_obser4
		REPLACE Cod_examen    WITH 4 
		
		*SELECT Nvo_Esta_exa
		*INDEX ON datoexamen TAG datoexamen
		*SET MULTILOCKS ON
		*=CURSORSETPROP('Buffering',5,'Nvo_Esta_exa')
		*TABLEUPDATE(.T.)
		*IF !SEEK(dato6,"Nvo_Esta_exa") THEN 
		*	FOUND()
		*	INSERT INTO Nvo_Esta_exa(año,mes,dia,cod_examen) ;
		values(vaño,vmes,vdia,vcodigoe)
		*ENDIF
		*REPLACE Nvo_Esta_exa.Cantidad WITH Nvo_Esta_exa.Cantidad+1
		*APPEND BLANK 
		*REPLACE año           WITH vaño
		*REPLACE mes           WITH vmes
		*REPLACE dia           WITH vdia
		*REPLACE Cod_examen    WITH vcodigoe
		*REPLACE Cantidad      WITH Numero
		
		*SELECT Nvo_Esta_pac
		*INDEX ON datopac TAG datopac
		*SET MULTILOCKS ON
		*=CURSORSETPROP('Buffering',5,'Nvo_Esta_pac')
		*TABLEUPDATE(.T.)
		*IF !SEEK(dato4,"Nvo_Esta_pac") THEN 
		*	FOUND()
		*	INSERT INTO Nvo_Esta_pac(año,mes,cod_paciente,cod_examen) ;
		values(vaño,vmes,vcodigop,vcodigoe)
		*ENDIF
		*REPLACE Nvo_Esta_pac.n_examen WITH Nvo_Esta_pac.n_examen+1
		*APPEND BLANK 
		*IF !SEEK(dato1,"Nvo_Esta_pac") THEN 
		*	FOUND()
		*	INSERT INTO Nvo_Esta_pac(año,mes,cod_paciente,n_examen,cod_examen) ;
		values(vaño,vmes,vcodigop,1,vcodigoe)
		*ENDIF
		*REPLACE Nvo_Esta_pac.n_examen WITH Nvo_Esta_pac.n_examen+1
		*REPLACE Esta_pac.cod_examen WITH vcodigoe
		
		SELECT Diversos
		SKIP
		*Numero=Numero+1
	ENDDO
	
	*WAIT WINDOW [Traslado de información de tabla: Examenes] NOWAIT 
	*SELECT Nvo_Examenes
	*APPEND FROM Examenes
	
	WAIT WINDOW [Traslado de información de tabla: Examenes de Heces] NOWAIT 
	*SELECT Nvo_Heces_enca
	*APPEND FROM Heces_enca
	SELECT Heces_enca
	GO TOP 
	*Numero=1
	DO WHILE !EOF()
		v_cod_p=(Heces_enca.Cod_paciente)
		*v_cod_u=(Heces_enca.Cod_usuario)
		v_cod_h=(Heces_enca.Cod_heces)
		*v_cod_m=(Diversos.Codigo_medico)
		v_fecha=(Heces_enca.Fecha_examen)
		v_color=(Heces_enca.Color)
		v_consi=(Heces_enca.Consistencia)
		v_mucus=(Heces_enca.Mucus)
		v_sangr=(Heces_enca.Sangre_oculta)
		v_levad=(Heces_enca.Levaduras)
		v_leuco=(Heces_enca.Leucocitos)
		v_hemat=(Heces_enca.Hematies)
		v_bacte=(Heces_enca.bacterias)
		v_macro=(Heces_enca.macroscopicos)
		v_micro=(Heces_enca.microscopicos)
		v_obser=(Heces_enca.observacion)
		v_ascah=(Heces_enca.ascaris_huevo)
		v_vasch=(Heces_enca.va_ashuevo)
		v_larva=(Heces_enca.larvas_ascaris)
		v_valaa=(Heces_enca.va_laascar)
		v_trich=(Heces_enca.trichuris_huevo)
		v_vatrh=(Heces_enca.va_trhuevo)
		v_larvt=(Heces_enca.larvas_trichuris)
		v_latri=(Heces_enca.va_latrich)
		v_uncih=(Heces_enca.uncina_huevo)
		v_vaunh=(Heces_enca.va_unhuevo)
		v_larvu=(Heces_enca.larvas_uncina)
		v_valau=(Heces_enca.va_launcin)
		v_hymeh=(Heces_enca.hymen_huevo)
		v_vahyh=(Heces_enca.va_hyhuevo)
		v_larvh=(Heces_enca.larvas_hymen)
		v_valah=(Heces_enca.va_lahymen)
		v_stroh=(Heces_enca.strongy_huevo)
		v_vasth=(Heces_enca.va_sthuevo)
		v_larvs=(Heces_enca.larvas_strongy)
		v_valas=(Heces_enca.va_lastron)
		v_otroh=(Heces_enca.otros_huevo)
		v_vaoth=(Heces_enca.va_othuevo)
		v_larvo=(Heces_enca.larvas_otros)
		v_valao=(Heces_enca.va_laotros)
		v_enthq=(Heces_enca.entamoh_quis)
		v_vaenh=(Heces_enca.va_enhquis)
		v_actih=(Heces_enca.acti_entamoh)
		v_vaceh=(Heces_enca.va_acentamh)
		v_entcq=(Heces_enca.entamoc_quis)
		v_vaenq=(Heces_enca.va_encquis)
		v_actic=(Heces_enca.acti_entamoc)
		v_vacec=(Heces_enca.va_acentamc)
		v_giarq=(Heces_enca.giardia_quis)
		v_vagiq=(Heces_enca.va_giquist)
		v_actig=(Heces_enca.acti_giardia)
		v_vaacg=(Heces_enca.va_acgiard)
		v_chilq=(Heces_enca.chiloma_quis)
		v_vachq=(Heces_enca.va_chquist)
		v_achil=(Heces_enca.acti_chiloma)
		v_vaacc=(Heces_enca.va_acchilo)
		v_endol=(Heces_enca.endolima_quis)
		v_vaenq=(Heces_enca.va_enquist)
		v_acend=(Heces_enca.acti_endolima)
		v_vaace=(Heces_enca.va_acendol)
		v_otroq=(Heces_enca.otro_quis)
		v_vaotq=(Heces_enca.va_otquist)
		v_acotr=(Heces_enca.acti_otro)
		v_vacot=(Heces_enca.va_acotro)
		*v_cod_e=(Heces_enca.cod_examen)
		vaño=ALLTRIM(STR(YEAR(v_fecha)))
		vmes=ALLTRIM(STR(MONTH(v_fecha)))
		vdia=ALLTRIM(STR(DAY(v_fecha)))
		vcodigoe=1
		*datos=ALLTRIM(vaño)+ALLTRIM(vmes)+ALLTRIM(STR(vcodigoe))
		*vcodigop=ALLTRIM(STR(v_cod_p))
		*vcodigom=v_cod_m
		dato16=vaño+vmes+vcodigop+STR(vcodigoe)
		dato18=vaño+vmes+vdia+STR(vcodigoe)
		SELECT Nvo_Heces_enca
		APPEND BLANK 
		REPLACE Cod_paciente     WITH v_cod_p
		*REPLACE Cod_usuario      WITH v_cod_u
		REPLACE Cod_heces        WITH v_cod_h
		REPLACE Fecha_examen     WITH v_fecha
		REPLACE Color            WITH v_color
		REPLACE Consistencia     WITH v_consi
		REPLACE Mucus            WITH v_mucus
		REPLACE Sangre_oculta    WITH v_sangr
		REPLACE Levaduras        WITH v_levad
		REPLACE Leucocitos       WITH v_leuco
		REPLACE Hematies         WITH v_hemat
		REPLACE Bacterias        WITH v_bacte
		REPLACE Macroscopicos    WITH v_macro
		REPLACE Microscopicos    WITH v_micro
		REPLACE Observacion      WITH v_obser
		REPLACE Ascaris_huevo    WITH v_ascah
		REPLACE Va_ashuevo       WITH v_vasch
		REPLACE Larvas_ascaris   WITH v_larva
		REPLACE Va_laascar       WITH v_valaa
		REPLACE Trichuris_huevo  WITH v_trich
		REPLACE Va_trhuevo       WITH v_vatrh
		REPLACE Larvas_trichuris WITH v_larvt
		REPLACE Va_latrich       WITH v_latri
		REPLACE Uncina_huevo     WITH v_uncih
		REPLACE Va_unhuevo       WITH v_vaunh			
		REPLACE Larvas_uncina    WITH v_larvu
		REPLACE Va_launcin       WITH v_valau
		REPLACE Hymen_huevo      WITH v_hymeh
		REPLACE Va_hyhuevo       WITH v_vahyh
		REPLACE Larvas_hymen     WITH v_larvh
		REPLACE Va_lahymen       WITH v_valah
		REPLACE Strongy_huevo    WITH v_stroh
		REPLACE Va_sthuevo       WITH v_vasth
		REPLACE Larvas_strongy   WITH v_larvs
		REPLACE Va_lastron       WITH v_valas
		REPLACE Otros_huevo      WITH v_otroh
		REPLACE Va_othuevo       WITH v_vaoth
		REPLACE Larvas_otros     WITH v_larvo
		REPLACE Va_laotros       WITH v_valao
		REPLACE Entamoh_quis     WITH v_enthq
		REPLACE Va_enhquis       WITH v_vaenh
		REPLACE Acti_entamoh     WITH v_actih
		REPLACE Va_acentamh      WITH v_vaceh
		REPLACE Entamoc_quis     WITH v_entcq
		REPLACE Va_encquis       WITH v_vaenq
		REPLACE Acti_entamoc     WITH v_actic
		REPLACE Va_acentamc      WITH v_vacec
		REPLACE Giardia_quis     WITH v_giarq
		REPLACE Va_giquist       WITH v_vagiq
		REPLACE Acti_giardia     WITH v_actig
		REPLACE Va_acgiard       WITH v_vaacg
		REPLACE Chiloma_quis     WITH v_chilq
		REPLACE Va_chquist       WITH v_vachq
		REPLACE Acti_chiloma     WITH v_achil
		REPLACE Va_acchilo       WITH v_vaacc
		REPLACE Endolima_quis    WITH v_endol
		REPLACE Va_enquist       WITH v_vaenq
		REPLACE Acti_endolima    WITH v_acend
		REPLACE Va_acendol       WITH v_vaace
		REPLACE Otro_quis        WITH v_otroq
		REPLACE Va_otquist       WITH v_vaotq
		REPLACE Acti_otro        WITH v_acotr
		REPLACE Va_acotro        WITH v_vacot
		REPLACE Cod_examen       WITH 1
		*REPLACE Cod_examen       WITH v_cod_e
						
		*SELECT Nvo_Esta_exa
		*INDEX ON datoexamen TAG datoexamen
		*SET MULTILOCKS ON
		*=CURSORSETPROP('Buffering',5,'Nvo_Esta_exa')
		*TABLEUPDATE(.T.)
		*IF !SEEK(dato18,"Nvo_Esta_exa") THEN 
		*	FOUND()
		*	INSERT INTO Nvo_Esta_exa(año,mes,dia,cod_examen) ;
		values(vaño,vmes,vdia,vcodigoe)
		*ENDIF
		*REPLACE Nvo_Esta_exa.Cantidad WITH Nvo_Esta_exa.Cantidad+1
		
		*SELECT Nvo_Esta_pac
		*INDEX ON datopac TAG datopac
		*SET MULTILOCKS ON
		*=CURSORSETPROP('Buffering',5,'Nvo_Esta_pac')
		*TABLEUPDATE(.T.)
		*IF !SEEK(dato16,"Nvo_Esta_pac") THEN 
		*	FOUND()
		*	INSERT INTO Nvo_Esta_pac(año,mes,cod_paciente,cod_examen) ;
		values(vaño,vmes,vcodigop,vcodigoe)
		*ENDIF
		*REPLACE Nvo_Esta_pac.n_examen WITH Nvo_Esta_pac.n_examen+1

		*SELECT Nvo_Esta_exa
		*APPEND BLANK
		*REPLACE año           WITH vaño
		*REPLACE mes           WITH vmes
		*REPLACE dia           WITH vdia
		*REPLACE Cod_examen    WITH vcodigoe
		*REPLACE Cantidad      WITH Numero
				
		SELECT Heces_enca
		SKIP
		*Numero=Numero+1
	ENDDO 
		
	WAIT WINDOW [Traslado de información de tabla: Examenes de Hematologia] NOWAIT 
	*SELECT Nvo_Hematologia
	*APPEND FROM Hematologia
	SELECT Hematologia
	GO TOP
	*Numero=1
	DO WHILE !EOF()
		v_cod_p=(Hematologia.Cod_paciente)
		v_cod_h=(Hematologia.Cod_hemo)
		v_cod_u=(Hematologia.Ingresadox)
		*v_cod_e=(Hematologia.Cod_examen)
		v_fecha=(Hematologia.Fecha_examen)
		*v_cod_m=(Diversos.Codigo_medico)
		v_globr=(Hematologia.Globulos_rojo)
		v_hemog=(Hematologia.Hemoglobina)
		v_hemat=(Hematologia.Hematocrito)
		v_vcm=(Hematologia.Vcm)
		v_gbcm=(Hematologia.Gbcm)
		v_chbcm=(Hematologia.Chbcm)
		v_globb=(Hematologia.globulos_blan)
		v_neutb=(Hematologia.neutro_banda)
		v_neuts=(Hematologia.neutro_segme)
		v_linfo=(Hematologia.linfocitos)
		v_eosin=(Hematologia.eosinofilos)
		v_basof=(Hematologia.basofilos)
		v_monoc=(Hematologia.monocitos)
		v_retic=(Hematologia.reticulocitos)
		v_plaqu=(Hematologia.plaquetas)
		v_eritr=(Hematologia.eritrosedimen)
		v_sangr=STR(Hematologia.sangramiento)
		v_coagu=STR(Hematologia.coagulacion)
		v_gotag=(Hematologia.gota_gruesa)
		v_obser=(Hematologia.Observaciones)
		vaño=ALLTRIM(STR(YEAR(v_fecha)))
		vmes=ALLTRIM(STR(MONTH(v_fecha)))
		vdia=ALLTRIM(STR(DAY(v_fecha)))
		vcodigoe=3
		vcodigop=ALLTRIM(STR(v_cod_p))
		*vcodigom=v_cod_m
		dato7=vaño+vmes+vcodigop+STR(vcodigoe)
		dato9=vaño+vmes+vdia+STR(vcodigoe)
		SELECT Nvo_Hematologia
		APPEND BLANK
		REPLACE Cod_paciente   WITH v_cod_p
		REPLACE Cod_hemo       WITH v_cod_h
		REPLACE Ingresadox     WITH v_cod_u
		REPLACE Fecha_examen   WITH v_fecha
		REPLACE Globulos_rojo  WITH v_globr
		REPLACE Hemoglobina    WITH v_hemog
		REPLACE Hematocrito    WITH v_hemat
		REPLACE Vcm            WITH v_vcm
		REPLACE Gbcm           WITH v_gbcm
		REPLACE Chbcm          WITH v_chbcm
		REPLACE globulos_blan  WITH v_globb
		REPLACE neutro_banda   WITH v_neutb
		REPLACE neutro_segme   WITH v_neuts
		REPLACE linfocitos     WITH v_linfo
		REPLACE eosinofilos    WITH v_eosin
		REPLACE basofilos      WITH v_basof
		REPLACE monocitos      WITH v_monoc
		REPLACE reticulocitos  WITH v_retic
		REPLACE plaquetas      WITH v_plaqu
		REPLACE eritrosedimen  WITH v_eritr
		REPLACE sangramiento   WITH v_sangr
		REPLACE coagulacion    WITH v_coagu
		REPLACE gota_gruesa    WITH v_gotag
		REPLACE Observaciones  WITH v_obser
		REPLACE Cod_examen     WITH 3 
		*REPLACE Cod_examen     WITH v_cod_e
		
		*SELECT Nvo_Esta_exa
		*APPEND BLANK 
		*REPLACE año           WITH vaño
		*REPLACE mes           WITH vmes
		*REPLACE dia           WITH vdia
		*REPLACE Cod_examen    WITH vcodigoe
		*REPLACE Cantidad      WITH Numero
		
		*SELECT Nvo_Esta_exa
		*INDEX ON datoexamen TAG datoexamen
		*SET MULTILOCKS ON
		*=CURSORSETPROP('Buffering',5,'Nvo_Esta_exa')
		*TABLEUPDATE(.T.)
		*IF !SEEK(dato9,"Nvo_Esta_exa") THEN 
		*	FOUND()
		*	INSERT INTO Nvo_Esta_exa(año,mes,dia,cod_examen) ;
		values(vaño,vmes,vdia,vcodigoe)
		*ENDIF
		*REPLACE Nvo_Esta_exa.Cantidad WITH Nvo_Esta_exa.Cantidad+1
		
		*SELECT Nvo_Esta_pac
		*INDEX ON datopac TAG datopac
		*SET MULTILOCKS ON
		*=CURSORSETPROP('Buffering',5,'Nvo_Esta_pac')
		*TABLEUPDATE(.T.)
		*IF !SEEK(dato7,"Nvo_Esta_pac") THEN 
		*	FOUND()
		*	INSERT INTO Nvo_Esta_pac(año,mes,cod_paciente,cod_examen) ;
		values(vaño,vmes,vcodigop,vcodigoe)
		*ENDIF
		*REPLACE Nvo_Esta_pac.n_examen WITH Nvo_Esta_pac.n_examen+1
		
		SELECT Hematologia
		SKIP
		*Numero=Numero+1
	ENDDO
	
	WAIT WINDOW [Traslado de información de tabla: Medico] NOWAIT 
	SELECT Nvo_Medico
	APPEND FROM Medico
	
	WAIT WINDOW [Traslado de información de tabla: Examenes de Orina] NOWAIT 
	*SELECT Nvo_Orina_fis
	*APPEND FROM Orina_fis
	SELECT Orina_fis
	GO TOP
	*Numero=1
	DO WHILE !EOF()
		v_cod_p=(Orina_fis.Cod_paciente)
		v_cod_o=(Orina_fis.Cod_orina)
		*v_cod_u=(Orina_fis.Cod_usuario)
		*v_cod_e=(Orina_fis.Cod_examen)
		v_fecha=(Orina_fis.Fecha_examen)
		*v_cod_m=(Diversos.Codigo_medico)
		v_color=(Orina_fis.Color)
		v_aspec=(Orina_fis.Aspecto)
		v_ph=(Orina_fis.Ph)
		v_densi=(Orina_fis.Densidad)
		v_nitri=(Orina_fis.Nitritos)
		v_gluco=(Orina_fis.Glucosa)
		v_prote=(Orina_fis.Proteina)
		v_pbili=(Orina_fis.P_biliares)
		v_cuerc=(Orina_fis.Cuerpos_cet)
		v_urobi=(Orina_fis.Urobilinogeno)
		v_hemog=(Orina_fis.Hemoglobina)
		v_sango=(Orina_fis.Sangre_oculta)
		v_hemat=(Orina_fis.Hematies)
		v_cilin=(Orina_fis.Cilindros)
		v_leuco=(Orina_fis.Leucocitos)
		v_celue=(Orina_fis.Celulas_epi)
		v_elemi=(Orina_fis.Elementos_mi)
		v_bacte=(Orina_fis.Bacterias)
		v_obser=(Orina_fis.Observaciones)
		vaño=ALLTRIM(STR(YEAR(v_fecha)))
		vmes=ALLTRIM(STR(MONTH(v_fecha)))
		vdia=ALLTRIM(STR(DAY(v_fecha)))
		vcodigoe=2
		vcodigop=ALLTRIM(STR(v_cod_p))
		*vcodigom=v_cod_m
		dato13=vaño+vmes+vcodigop+STR(vcodigoe)
		dato15=vaño+vmes+vdia+STR(vcodigoe)
		SELECT Nvo_Orina_fis
		APPEND BLANK
		REPLACE Cod_paciente   WITH v_cod_p
		REPLACE Cod_orina      WITH v_cod_o
		*REPLACE Cod_usuario   WITH v_cod_u
		REPLACE Fecha_examen   WITH v_fecha
		REPLACE Color          WITH v_color
		REPLACE Aspecto        WITH v_aspec
		REPLACE Ph             WITH v_ph
		REPLACE Densidad       WITH v_densi
		REPLACE Nitritos       WITH v_nitri
		REPLACE Glucosa        WITH v_gluco
		REPLACE Proteina       WITH v_prote
		REPLACE P_biliares     WITH v_pbili
		REPLACE Cuerpos_cet    WITH v_cuerc
		REPLACE Urobilinogeno  WITH v_urobi
		REPLACE Hemoglobina    WITH v_hemog
		REPLACE Sangre_oculta  WITH v_sango
		REPLACE Hematies       WITH v_hemat
		REPLACE Cilindros      WITH v_cilin
		REPLACE Leucocitos     WITH v_leuco
		REPLACE Celulas_epi    WITH v_celue
		REPLACE Elementos_mi   WITH v_elemi
		REPLACE Bacterias      WITH v_bacte
		REPLACE Observaciones  WITH v_obser
		REPLACE Cod_examen     WITH 2 
		*REPLACE Cod_examen     WITH v_cod_e
		
		*SELECT Nvo_Esta_exa
		*APPEND BLANK 
		*REPLACE año           WITH vaño
		*REPLACE mes           WITH vmes
		*REPLACE dia           WITH vdia
		*REPLACE Cod_examen    WITH vcodigoe
		*REPLACE Cantidad      WITH Numero
		
		*SELECT Nvo_Esta_exa
		*INDEX ON datoexamen TAG datoexamen
		*SET MULTILOCKS ON
		*=CURSORSETPROP('Buffering',5,'Nvo_Esta_exa')
		*TABLEUPDATE(.T.)
		*IF !SEEK(dato15,"Nvo_Esta_exa") THEN 
		*	FOUND()
		*	INSERT INTO Nvo_Esta_exa(año,mes,dia,cod_examen) ;
		values(vaño,vmes,vdia,vcodigoe)
		*ENDIF
		*REPLACE Nvo_Esta_exa.Cantidad WITH Nvo_Esta_exa.Cantidad+1
		
		*SELECT Nvo_Esta_pac
		*INDEX ON datopac TAG datopac
		*SET MULTILOCKS ON
		*=CURSORSETPROP('Buffering',5,'Nvo_Esta_pac')
		*TABLEUPDATE(.T.)
		*IF !SEEK(dato13,"Nvo_Esta_pac") THEN 
		*	FOUND()
		*	INSERT INTO Nvo_Esta_pac(año,mes,cod_paciente,cod_examen) ;
		values(vaño,vmes,vcodigop,vcodigoe)
		*ENDIF
		*REPLACE Nvo_Esta_pac.n_examen WITH Nvo_Esta_pac.n_examen+1
		
		SELECT Orina_fis
		SKIP
		*Numero=Numero+1
	ENDDO
	
	WAIT WINDOW [Traslado de información de tabla: Informacion de Pacientes] NOWAIT 
	
	*SELECT Paciente
	*GO TOP 
	*J=ALLTRIM(Paciente.Apellidos+","+ALLTRIM(Paciente.Nombres))
	*DO WHILE !EOF()
	*	LOCATE FOR ALLTRIM(ALLTRIM(Paciente.Apellidos+","+ALLTRIM(Paciente.Nombres)))=J
	*	DO WHILE FOUND()
	*		INSERT INTO Nvo_Repetido(Cod_paciente,Valor_enc) values(Paciente.Cod_paciente,J)
	*		CONTINUE
	*	ENDDO
	*	
	*	SELECT Paciente
	*	SKIP
	*	J=ALLTRIM(Paciente.Apellidos+","+ALLTRIM(Paciente.Nombres))
	*ENDDO
	
	SELECT Nvo_Paciente
	APPEND FROM Paciente
	
	*WAIT WINDOW [Traslado de información de tabla: Lista de Pruebas Quimicas] NOWAIT 
	*SELECT Nvo_Prue_qui
	*APPEND FROM Prue_qui
	
	*WAIT WINDOW [Traslado de información de tabla: Examenes de Quimica Individual] NOWAIT 
	*SELECT Nvo_Quimejor
	*APPEND FROM Quimejor
	
	WAIT WINDOW [Traslado de información de tabla: Examenes de Quimica Todos] NOWAIT 
	*SELECT Nvo_Quimica
	*APPEND FROM Quimica
	SELECT Quimica
	GO TOP
	*Numero=1
	DO WHILE !EOF()
		v_cod_p=(Quimica.cod_paciente)
		v_cod_q=(Quimica.cod_quimica)
		v_fecha=(Quimica.fecha_examen)
		v_cod_u=(Quimica.cod_usuario)
		*v_cod_e=(Quimica.cod_examen)
		*v_cod_m=(Diversos.Codigo_medico)
		v_gluco=val(Quimica.glucosa)
		v_rgluc=(Quimica.rango_gluco)
		*v_mrgluc=alltrim(Quimica.m_rangluco)
		v_glupp=val(Quimica.glucosa_pp)
		v_rglup=(Quimica.rango_glupp)
		*v_mrglup=alltrim(Quimica.m_ranglupp)
		v_gluct=val(Quimica.glucosa_tami)
		v_rglut=(Quimica.rango_gluta)
		*v_mrglut=alltrim(Quimica.m_rangluta)
		v_creat=val(Quimica.creatinina)
		v_rcrea=(Quimica.rango_creat)
		*v_mrcrea=alltrim(Quimica.m_rancreat)		
		v_aciur=val(Quimica.acido_urico)
		v_racid=(Quimica.rango_acuri)
		*v_mracid=alltrim(Quimica.m_ranacuri)		
		v_nitro=val(Quimica.nitrogeno_ure)
		v_rnitu=(Quimica.rango_nitro)
		*v_mrnitu=alltrim(Quimica.m_rannitro)		
		v_urea=val(Quimica.urea)
		v_rurea=(Quimica.rango_urea)
		*v_mrurea=alltrim(Quimica.m_ranurea)
		v_coles=val(Quimica.colesterol)
		v_rcole=(Quimica.rango_coles)
		*v_mrcole=alltrim(Quimica.m_rancoles)		
		v_trigl=val(Quimica.trigliceridos)
		v_rtrig=(Quimica.rango_trigl)
		*v_mrtrig=alltrim(Quimica.m_rantrigl)
		v_proto=val(Quimica.proteinas_tot)
		v_rprot=(Quimica.rango_prote)
		*v_mrprot=alltrim(Quimica.m_ranprote)
		v_calci=val(Quimica.calcio)
		v_rcalc=(Quimica.rango_calc)
		*v_mrcalc=alltrim(Quimica.m_rancalc)		
		v_fosfo=val(Quimica.fosforo)
		v_rfosf=(Quimica.rango_fosf)
		*v_mrfosf=alltrim(Quimica.m_ranfosf)
		v_cloro=val(Quimica.cloro)
		v_rclor=(Quimica.rango_cloro)
		*v_mrclor=alltrim(Quimica.m_rancloro)		
		v_potas=val(Quimica.potasio)
		v_rpota=(Quimica.rango_pota)
		*v_mrpota=alltrim(Quimica.m_ranpota)
		v_magne=val(Quimica.magnesio)
		v_rmagn=(Quimica.rango_magn)
		*v_mrmagn=alltrim(Quimica.m_ranmagn)
		v_sodio=val(Quimica.sodio)
		v_rsodi=(Quimica.rango_sodio)
		*v_mrsodi=alltrim(Quimica.m_ransodio)
		v_lipas=val(Quimica.lipasa)
		v_rlipa=(Quimica.rango_lipa)
		*v_mrlipa=alltrim(Quimica.m_ranlipa)
		v_fosfa=val(Quimica.fosfatasa_alca)
		v_rfosa=(Quimica.rango_fosal)
		*v_mrfosa=alltrim(Quimica.m_ranfosal)
		v_fosta=val(Quimica.fosfatasa_aci)
		v_rfost=(Quimica.rango_fosac)
		*v_mrfost=alltrim(Quimica.m_ranfosac)		
		v_amila=val(Quimica.amilasa)
		v_ramil=(Quimica.rango_amil)
		*v_mramil=alltrim(Quimica.m_ranamil)
		v_deshi=val(Quimica.deshidrogena)
		v_rdesh=(Quimica.rango_desh)
		*v_mrdesh=alltrim(Quimica.m_randesh)
		v_hiese=val(Quimica.hierro_serico)
		
		v_porsa=val(Quimica.porcentaje_sat)
		
		v_hdl=val(Quimica.hdl)
		v_rahdl=(Quimica.rango_hdl)
		*v_mrahdl=alltrim(Quimica.m_ranhdl)
		v_ldl=val(Quimica.ldl)
		v_raldl=(Quimica.rango_ldl)
		*v_mraldl=alltrim(Quimica.m_ranldl)
		v_got=val(Quimica.got)
		v_ragot=(Quimica.rango_got)
		*v_mragot=alltrim(Quimica.m_rangot)
		v_gpt=val(Quimica.gpt)
		v_ragpt=(Quimica.rango_gpt)
		*v_mragpt=alltrim(Quimica.m_rangpt)
		v_bitot=val(Quimica.bilirrubina_tota)
		v_rabit=(Quimica.rango_bilto)
		*v_mrabit=alltrim(Quimica.m_ranbilto)
		v_bindi=val(Quimica.bilirrubina_indi)
		v_rabin=(Quimica.rango_bilin)
		*v_mrabin=alltrim(Quimica.m_ranbilin)
		v_bidir=val(Quimica.bilirrubina_dire)
		v_rabid=(Quimica.rango_bildi)
		*v_mrabid=alltrim(Quimica.m_ranbildi)
		v_album=val(Quimica.albumina)
		v_ralbu=(Quimica.rango_albu)
		*v_mralbu=alltrim(Quimica.m_ranalbu)
		v_globu=val(Quimica.globulina)
		v_rglob=(Quimica.rango_glob)
		*v_mrglob=alltrim(Quimica.m_ranglob)
		v_relag=val(Quimica.relacion_ag)
		v_rarag=(Quimica.rango_relag)
		*v_mrarag=alltrim(Quimica.m_ranrelag)
		vaño=ALLTRIM(STR(YEAR(v_fecha)))
		vmes=ALLTRIM(STR(MONTH(v_fecha)))
		vdia=ALLTRIM(STR(DAY(v_fecha)))
		vcodigoe=5
		vcodigop=ALLTRIM(STR(v_cod_p))
		*vcodigom=v_cod_m
		dato19=vaño+vmes+vcodigop+STR(vcodigoe)
		dato21=vaño+vmes+vdia+STR(vcodigoe)
		SELECT Nvo_Quimica
		APPEND BLANK
		REPLACE Cod_paciente       WITH v_cod_p
		REPLACE cod_quimica        WITH v_cod_q
		REPLACE fecha_examen       WITH v_fecha
		REPLACE cod_usuario        WITH v_cod_u
		*REPLACE cod_examen         WITH v_cod_e
		REPLACE glucosa            WITH v_gluco
		REPLACE rango_gluco        WITH v_rgluc
		*REPLACE m_rangluco        WITH v_mrgluc
		REPLACE glucosa_pp         WITH v_glupp
		REPLACE rango_glupp        WITH v_rglup
		*REPLACE m_ranglupp        WITH v_mrglup
		REPLACE glucosa_tami       WITH v_gluct
		REPLACE rango_gluta        WITH v_rglut
		*REPLACE m_rangluta        WITH v_mrglut
		REPLACE creatinina         WITH v_creat
		REPLACE rango_creat        WITH v_rcrea
		*REPLACE m_rancreat        WITH v_mrcrea
		REPLACE acido_urico        WITH v_aciur
		REPLACE rango_acuri        WITH v_racid
		*REPLACE m_ranacuri        WITH v_mracid
		REPLACE nitrogeno_ure      WITH v_nitro
		REPLACE rango_nitro        WITH v_rnitu
		*REPLACE m_rannitro        WITH v_mrnitu
		REPLACE urea               WITH v_urea
		REPLACE rango_urea         WITH v_rurea
		*REPLACE m_ranurea         WITH v_mrurea
		REPLACE colesterol         WITH v_coles
		REPLACE rango_coles        WITH v_rcole
		*REPLACE m_rancoles        WITH v_mrcole
		REPLACE trigliceridos      WITH v_trigl
		REPLACE rango_trigl        WITH v_rtrig
		*REPLACE m_rantrigl        WITH v_mrtrig
		REPLACE proteinas_tot      WITH v_proto
		REPLACE rango_prote        WITH v_rprot
		*REPLACE m_ranprote        WITH v_mrprot
		REPLACE calcio             WITH v_calci
		REPLACE rango_calc         WITH v_rcalc
		*REPLACE m_rancalc         WITH v_mrcalc
		REPLACE fosforo            WITH v_fosfo
		REPLACE rango_fosf         WITH v_rfosf
		*REPLACE m_ranfosf         WITH v_mrfosf
		REPLACE cloro              WITH v_cloro
		REPLACE rango_cloro        WITH v_rclor
		*REPLACE m_rancloro        WITH v_mrclor
		REPLACE potasio            WITH v_potas
		REPLACE rango_pota         WITH v_rpota
		*REPLACE m_ranpota         WITH v_mrpota
		REPLACE magnesio           WITH v_magne
		REPLACE rango_magn         WITH v_rmagn
		*REPLACE m_ranmagn         WITH v_mrmagn
		REPLACE sodio              WITH v_sodio
		REPLACE rango_sodio        WITH v_rsodi
		*REPLACE m_ransodio        WITH v_mrsodi
		REPLACE lipasa             WITH v_lipas
		REPLACE rango_lipa         WITH v_rlipa
		*REPLACE m_ranlipa         WITH v_mrlipa
		REPLACE fosfatasa_alca     WITH v_fosfa
		REPLACE rango_fosal        WITH v_rfosa
		*REPLACE m_ranfosal        WITH v_mrfosa
		REPLACE fosfatasa_aci      WITH v_fosta
		REPLACE rango_fosac        WITH v_rfost
		*REPLACE m_ranfosac        WITH v_mrfost
		REPLACE amilasa            WITH v_amila
		REPLACE rango_amil         WITH v_ramil
		*REPLACE m_ranamil         WITH v_mramil
		REPLACE deshidrogena       WITH v_deshi
		REPLACE rango_desh         WITH v_rdesh
		*REPLACE m_randesh         WITH v_mrdesh
		REPLACE hierro_serico      WITH v_hiese
		
		REPLACE porcentaje_sat     WITH v_porsa
		
		REPLACE hdl                WITH v_hdl
		REPLACE rango_hdl          WITH v_rahdl
		*REPLACE m_ranhdl          WITH v_mrahdl
		REPLACE ldl                WITH v_ldl
		REPLACE rango_ldl          WITH v_raldl
		*REPLACE m_ranldl          WITH v_mraldl
		REPLACE got                WITH v_got
		REPLACE rango_got          WITH v_ragot
		*REPLACE m_rangot          WITH v_mragot
		REPLACE gpt                WITH v_gpt
		REPLACE rango_gpt          WITH v_ragpt
		*REPLACE m_rangpt          WITH v_mragpt
		REPLACE bilirrubina_tota   WITH v_bitot
		REPLACE rango_bilto        WITH v_rabit
		*REPLACE m_ranbilto        WITH v_mrabit
		REPLACE bilirrubina_indi   WITH v_bindi
		REPLACE rango_bilin        WITH v_rabin
		*REPLACE m_ranbilin        WITH v_mrabin
		REPLACE bilirrubina_dire   WITH v_bidir
		REPLACE rango_bildi        WITH v_rabid
		*REPLACE m_ranbildi        WITH v_mrabid
		REPLACE albumina           WITH v_album
		REPLACE rango_albu         WITH v_ralbu
		*REPLACE m_ranalbu         WITH v_mralbu
		REPLACE globulina          WITH v_globu
		REPLACE rango_glob         WITH v_rglob
		*REPLACE m_ranglob         WITH v_mrglob
		REPLACE relacion_ag        WITH v_relag
		REPLACE rango_relag        WITH v_rarag
		*REPLACE m_ranrelag        WITH v_mrarag
		REPLACE Cod_examen         WITH 5 
		*REPLACE Cod_examen         WITH v_cod_e
		
		*SELECT Nvo_Esta_exa
		*APPEND BLANK 
		*REPLACE año           WITH vaño
		*REPLACE mes           WITH vmes
		*REPLACE dia           WITH vdia
		*REPLACE Cod_examen    WITH vcodigoe
		*REPLACE Cantidad      WITH Numero
		
		*SELECT Nvo_Esta_exa
		*INDEX ON datoexamen TAG datoexamen
		*SET MULTILOCKS ON
		*=CURSORSETPROP('Buffering',5,'Nvo_Esta_exa')
		*TABLEUPDATE(.T.)
		*IF !SEEK(dato21,"Nvo_Esta_exa") THEN 
		*	FOUND()
		*	INSERT INTO Nvo_Esta_exa(año,mes,dia,cod_examen) ;
		values(vaño,vmes,vdia,vcodigoe)
		*ENDIF
		*REPLACE Nvo_Esta_exa.Cantidad WITH Nvo_Esta_exa.Cantidad+1
		
		*SELECT Nvo_Esta_pac
		*INDEX ON datopac TAG datopac
		*SET MULTILOCKS ON
		*=CURSORSETPROP('Buffering',5,'Nvo_Esta_pac')
		*TABLEUPDATE(.T.)
		*IF !SEEK(dato19,"Nvo_Esta_pac") THEN 
		*	FOUND()
		*	INSERT INTO Nvo_Esta_pac(año,mes,cod_paciente,cod_examen) ;
		values(vaño,vmes,vcodigop,vcodigoe)
		*ENDIF
		*REPLACE Nvo_Esta_pac.n_examen WITH Nvo_Esta_pac.n_examen+1
		
		SELECT Quimica
		SKIP
		*Numero=Numero+1
	ENDDO
	
	*INSERT INTO Nvo_Correlativo(Cod_batelo,Cod_cabeza,Cod_flagelo,Cod_usuario,;
	Cod_antibi,Cod_bacter,Indicador,Cod_cultivo,Cod_examen) values(1,19,1,5,5,5,5,3,7) 	
	
	WAIT WINDOW [Traslado de información de tabla: Usuario] NOWAIT 
	SELECT Nvo_Usuario
	APPEND FROM Usuario
	
ENDIF

CLOSE TABLES ALL 
SET DEFAULT TO &DirectActual
WAIT WINDOW [Traslado realizado con Éxito.] NOWAIT 

	
	
	
	
